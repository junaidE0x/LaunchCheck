import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES, SAMPLE_CODE, maskSecrets } from '../rules.js'

const getRule = (id) => RULES.find((rule) => rule.id === id)
const flagged = (id, line) => getRule(id).test(line)
const scan = (source) => source.split('\n').flatMap((line, index) =>
  RULES.flatMap((rule) => rule.test(line) ? [{ ruleId: rule.id, line: index + 1 }] : []))

test('hardcoded secret detection', () => {
  const rule = getRule('hardcoded-secret')
  const cases = [
    'const API_KEY = "sk-test-7f91b2c4d5e6f7g8";',
    'OPENAI_API_KEY="abc123def456";',
    'DB_PASSWORD = "s3cr3tPass";',
    'const authToken = "tok_9f8e7d6c5b4a";',
    '{"apiKey": "live_key_123456"}',
    'const password = "pa\'ssword123";',
    'password: `my-secret-value`',
    "secret = 'another-secret'",
    'MY_PRIVATE_KEY = "-----BEGIN KEY-----"',
  ]
  cases.forEach((line) => assert.equal(rule.test(line), true, line))
})

test('labels without a quoted value are ignored', () => {
  const rule = getRule('hardcoded-secret')
  ;[
    'const password = process.env.DB_PASSWORD;',
    'password = getUserPassword()',
    'token = "abc"',
    '// password = "commented-out-secret"',
  ].forEach((line) => assert.equal(rule.test(line), false, line))
})

test('password words in labels and ternaries are not flagged as secrets', () => {
  const rule = getRule('hardcoded-secret')
  ;[
    "aria-label={show ? 'Hide password' : 'Show password'}",
    "const label = show ? 'Hide password' : 'Show password'",
    "type={show ? 'password' : 'text'}",
    'const hint = "Enter password: ****";',
  ].forEach((line) => assert.equal(rule.test(line), false, line))

  ;[
    '{"password": "hunter2abc"}',
    "const opts = { password: 'hunter2abc' };",
  ].forEach((line) => assert.equal(rule.test(line), true, line))

  const label = "aria-label={show ? 'Hide password' : 'Show password'}"
  assert.equal(maskSecrets(label), label)
})

test('maskSecrets uses the shared pattern and hides the value', () => {
  assert.equal(
    maskSecrets('const API_KEY = "sk-test-7f91b2c4d5e6f7g8";'),
    'const API_KEY = "••••••••••";',
  )
  assert.equal(
    maskSecrets('OPENAI_API_KEY="abc123def456";'),
    'OPENAI_API_KEY="••••••••••";',
  )
  assert.equal(
    maskSecrets('DB_PASSWORD = "s3cr3tPass";'),
    'DB_PASSWORD = "••••••••••";',
  )
  assert.equal(
    maskSecrets('const authToken = "tok_9f8e7d6c5b4a";'),
    'const authToken = "••••••••••";',
  )
  assert.equal(
    maskSecrets('{"apiKey": "live_key_123456"}'),
    '{"apiKey": "••••••••••"}',
  )
  assert.equal(
    maskSecrets('password: `my-secret-value`'),
    'password: `••••••••••`',
  )
  assert.equal(
    maskSecrets("secret = 'another-secret'"),
    "secret = '••••••••••'",
  )
})

test('passwords with apostrophes are detected and masked without leaking', () => {
  const line = `const password = "pa'ssword123";`
  assert.equal(flagged('hardcoded-secret', line), true)
  const masked = maskSecrets(line)
  assert.equal(masked, 'const password = "••••••••••";')
  assert.ok(!masked.includes("pa'ssword"))
})

test('maskSecrets is global', () => {
  const line = 'const API_KEY = "secret-value-1"; const authToken = "secret-value-2";'
  const masked = maskSecrets(line)
  assert.equal(masked, 'const API_KEY = "••••••••••"; const authToken = "••••••••••";')
  assert.ok(!masked.includes('secret-value'))
})

test('common key formats and Bearer tokens are masked', () => {
  const bearer = maskSecrets('Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk')
  assert.equal(bearer, 'Authorization: Bearer ••••••••••')
  assert.ok(!bearer.includes('eyJ'))

  const openai = maskSecrets('use sk-proj-abcdefghijklmnopqrstuvwxyz now')
  assert.ok(!openai.includes('abcdefghijklmnop'))
  assert.ok(openai.includes('••••••••••'))

  const aws = maskSecrets('AKIAIOSFODNN7EXAMPLE')
  assert.equal(aws, '••••••••••')

  const github = maskSecrets('ghp_1234567890abcdefghijklmnopqrstuvwxyz')
  assert.equal(github, '••••••••••')

  const stripe = maskSecrets('sk_live_1234567890abcdef')
  assert.equal(stripe, '••••••••••')

  const google = maskSecrets('AIzaSyA1234567890abcdefghijklmnopqrs')
  assert.equal(google, '••••••••••')
})

test('localhost and 127.0.0.1 links are not flagged', () => {
  ;[
    'const api = "http://localhost:3000/api";',
    "fetch('http://localhost/users')",
    'const api = "http://127.0.0.1:8080/api";',
    'fetch("http://127.0.0.1/health")',
  ].forEach((line) => assert.equal(flagged('http-link', line), false, line))
})

test('XML and SVG namespace URLs are not flagged', () => {
  ;[
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>',
    '<html xmlns="http://www.w3.org/1999/xhtml">',
    'const xlink = "http://www.w3.org/1999/xlink";',
    'const xml = "http://www.w3.org/XML/1998/namespace";',
  ].forEach((line) => assert.equal(flagged('http-link', line), false, line))
})

test('real HTTP links are still flagged', () => {
  ;[
    'const endpoint = "http://api.example.dev/profile";',
    'fetch("http://example.com/data")',
    'const local = "http://localhost:3000"; const remote = "http://example.com";',
  ].forEach((line) => assert.equal(flagged('http-link', line), true, line))
})

test('empty and fixed-text innerHTML are not flagged', () => {
  ;[
    'el.innerHTML = "";',
    "el.innerHTML = '';",
    "el.innerHTML = `<p>Static text</p>`;",
    'el.innerHTML = "Hello there";',
    'el.innerHTML = \'<span>Fixed</span>\';',
    '// el.innerHTML = userInput;',
  ].forEach((line) => assert.equal(flagged('inner-html', line), false, line))
})

test('dynamic innerHTML is flagged', () => {
  ;[
    'panel.innerHTML = "Hello, " + name;',
    'el.innerHTML = userInput;',
    'el.innerHTML = `Hello ${name}`;',
    'el.innerHTML += "<br>" + row;',
    'el.innerHTML = sanitize(html);',
    'el.innerHTML = "fixed" + suffix;',
  ].forEach((line) => assert.equal(flagged('inner-html', line), true, line))
})

test('eval mentioned only in comments is not flagged', () => {
  ;[
    '// eval(userInput) is dangerous',
    '/* eval(userInput) */',
    '// never use eval() on user text',
    'const x = 1; // eval(x)',
  ].forEach((line) => assert.equal(flagged('eval', line), false, line))
})

test('real eval calls are still flagged', () => {
  ;[
    'const result = eval(userProvidedFilter);',
    'window.eval("1+1")',
    '/* note */ eval(code);',
  ].forEach((line) => assert.equal(flagged('eval', line), true, line))
})

test('sensitive localStorage use is still flagged', () => {
  assert.equal(flagged('sensitive-storage', 'localStorage.setItem("authToken", value)'), true)
  assert.equal(flagged('sensitive-storage', 'localStorage.getItem("theme")'), false)
})

test('fresh files only contain the expected findings', () => {
  const findings = scan([
    'const host = "http://localhost:5173";',
    '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    'el.innerHTML = "";',
    'el.innerHTML = "Static";',
    '// eval(x)',
    'const key = "safe";',
  ].join('\n'))
  assert.deepEqual(findings, [])
})

test('sample code still produces its findings', () => {
  const ids = new Set(scan(SAMPLE_CODE).map((finding) => finding.ruleId))
  assert.deepEqual([...ids].sort(), ['eval', 'hardcoded-secret', 'http-link', 'inner-html', 'sensitive-storage'])
})
