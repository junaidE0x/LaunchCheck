import test from 'node:test'
import assert from 'node:assert/strict'
import { SAMPLE_CODE } from '../rules.js'
import { scanText, scanFiles, scoreFindings, findInnerHtmlLines } from '../scanner.js'

const ruleIds = (findings) => findings.map((finding) => finding.ruleId)

test('scanText finds the five sample issues and masks the secret', () => {
  const findings = scanText(SAMPLE_CODE, { fileName: 'sample-dashboard.js' })
  assert.deepEqual([...new Set(ruleIds(findings))].sort(), [
    'eval', 'hardcoded-secret', 'http-link', 'inner-html', 'sensitive-storage',
  ])
  const secret = findings.find((finding) => finding.ruleId === 'hardcoded-secret')
  assert.ok(secret.source.includes('••••••••••'))
  assert.ok(!secret.source.includes('sk-test'))
  assert.equal(scoreFindings(findings), 30)
})

test('Acorn flags user input flowing into innerHTML', () => {
  const cases = [
    `const user = prompt("Name?");\npanel.innerHTML = user;`,
    `function render(name) {\n  panel.innerHTML = "Hello, " + name;\n}`,
    `const q = new URLSearchParams(location.search);\nconst term = q.get("q");\nel.innerHTML = \`<b>\${term}</b>\`;`,
    `app.get("/", (req, res) => {\n  const html = req.query.name;\n  res.innerHTML = html;\n});`,
    `const t = document.querySelector("#name").value;\noutput.innerHTML = t;`,
    `let row = localStorage.getItem("row");\ndiv.innerHTML += row;`,
    `const x = userInput;\nbox.innerHTML = x.trim();`,
    `const resp = await fetch("/api/me");\nconst data = await resp.text();\nbox.innerHTML = data;`,
    `function show(el, msg) {\n  el.innerHTML = msg;\n}`,
  ]
  cases.forEach((source) => {
    const lines = findInnerHtmlLines(source)
    assert.ok(Array.isArray(lines) && lines.length > 0, `expected a finding for: ${source}`)
    const finding = scanText(source, { fileName: 'app.js' }).find((item) => item.ruleId === 'inner-html')
    assert.ok(finding, `expected inner-html finding for: ${source}`)
  })
})

test('Acorn does not flag fixed, empty or locally safe innerHTML', () => {
  const cases = [
    `el.innerHTML = "";`,
    `el.innerHTML = "<p>Static text</p>";`,
    `const title = "Welcome";\nel.innerHTML = title;`,
    `const html = "<span>Hi</span>";\nel.innerHTML = html;`,
    `el.innerHTML = \`<p>Fixed</p>\`;`,
    `function render() {\n  const msg = "Ready";\n  el.innerHTML = msg;\n}`,
    `// el.innerHTML = userInput;`,
    `const safe = "fixed" + " text";\nel.innerHTML = safe;`,
  ]
  cases.forEach((source) => {
    assert.deepEqual(findInnerHtmlLines(source), [], `expected no finding for: ${source}`)
    const finding = scanText(source, { fileName: 'app.js' }).find((item) => item.ruleId === 'inner-html')
    assert.equal(finding, undefined, `expected no finding for: ${source}`)
  })
})

test('Acorn reports the assignment line', () => {
  const source = `const name = prompt("x");\nconst other = 1;\npanel.innerHTML = name;`
  assert.deepEqual(findInnerHtmlLines(source), [3])
  const finding = scanText(source, { fileName: 'app.js' }).find((item) => item.ruleId === 'inner-html')
  assert.equal(finding.line, 3)
})

test('invalid JavaScript falls back to pattern rules for innerHTML', () => {
  const source = `const = broken syntax;\nconst user = prompt("x");\npanel.innerHTML = "Hello, " + user;\nmsg.innerHTML = "";`
  assert.equal(findInnerHtmlLines(source), null)
  const findings = scanText(source, { fileName: 'broken.js' }).filter((item) => item.ruleId === 'inner-html')
  assert.equal(findings.length, 1)
  assert.equal(findings[0].line, 3)
})

test('non-JavaScript files use pattern rules', () => {
  const html = `<div id="out"></div>\n<script>el.innerHTML = "Hello, " + name;</script>\n<p>el.innerHTML = "";</p>`
  const findings = scanText(html, { fileName: 'index.html' }).filter((item) => item.ruleId === 'inner-html')
  assert.equal(findings.length, 1)
  assert.equal(findings[0].line, 2)
})

test('scanFiles scans many files and keeps the file name', () => {
  const results = scanFiles([
    { name: 'a.js', content: 'const API_KEY = "sk-test-7f91b2c4d5e6f7g8";' },
    { name: 'b.js', content: 'const url = "http://example.com";' },
    { name: 'c.js', content: 'const ok = "http://localhost:3000";' },
  ])
  assert.equal(results.length, 3)
  assert.deepEqual(ruleIds(results[0].findings), ['hardcoded-secret'])
  assert.deepEqual(ruleIds(results[1].findings), ['http-link'])
  assert.deepEqual(results[2].findings, [])
  results.forEach((result) => {
    result.findings.forEach((finding) => assert.equal(finding.fileName, result.fileName))
  })
})

test('findings never contain the raw secret', () => {
  const source = `const API_KEY = "sk-test-7f91b2c4d5e6f7g8";\nconst DB_PASSWORD = "pa'ssword123";`
  const findings = scanText(source, { fileName: 'secrets.js' })
  const text = JSON.stringify(findings)
  assert.ok(!text.includes('sk-test'))
  assert.ok(!text.includes("pa'ssword"))
})
