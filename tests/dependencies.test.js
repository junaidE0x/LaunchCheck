import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLockfile, compareVersions, pickFixedVersion } from '../lib/dependencies.js'
import { parseRepoUrl, classifyPath, LIMITS } from '../netlify/functions/github.js'

test('parseLockfile reads lockfileVersion 3 packages', () => {
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { name: 'demo', version: '1.0.0' },
      'node_modules/lodash': { version: '4.17.20' },
      'node_modules/@scope/pkg': { version: '2.1.0' },
      'node_modules/a/node_modules/b': { version: '1.2.3' },
      'node_modules/linked': { version: '1.0.0', link: true },
      'vendor/lib': { version: '9.9.9' },
    },
  })
  const parsed = parseLockfile(lock)
  assert.equal(parsed.error, undefined)
  assert.deepEqual(parsed.packages, [
    { name: 'lodash', version: '4.17.20' },
    { name: '@scope/pkg', version: '2.1.0' },
    { name: 'b', version: '1.2.3' },
  ])
})

test('parseLockfile reads lockfileVersion 1 dependencies', () => {
  const lock = JSON.stringify({
    lockfileVersion: 1,
    dependencies: {
      lodash: { version: '4.17.15', dependencies: { nested: { version: '1.0.0' } } },
      local: { version: 'file:../local' },
    },
  })
  const parsed = parseLockfile(lock)
  assert.deepEqual(parsed.packages, [
    { name: 'lodash', version: '4.17.15' },
    { name: 'nested', version: '1.0.0' },
  ])
})

test('parseLockfile reports skipped and broken lock files', () => {
  assert.match(parseLockfile('not json').error, /not valid JSON/)
  assert.match(parseLockfile(JSON.stringify({ lockfileVersion: 3, packages: { '': {} } })).error, /No exact package versions/)
})

test('compareVersions and pickFixedVersion', () => {
  assert.ok(compareVersions('4.17.21', '4.17.20') > 0)
  assert.ok(compareVersions('1.0.0', '1.0.0-beta.1') > 0)
  assert.equal(compareVersions('1.2.3', '1.2.3'), 0)

  const vuln = {
    affected: [{
      package: { ecosystem: 'npm', name: 'lodash' },
      ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '4.17.21' }] }],
    }],
  }
  assert.equal(pickFixedVersion(vuln, 'lodash', '4.17.20'), '4.17.21')
  assert.equal(pickFixedVersion(vuln, 'lodash', '4.17.21'), '4.17.21')
  assert.equal(pickFixedVersion({ affected: [] }, 'lodash', '4.17.20'), null)
  assert.equal(pickFixedVersion(vuln, 'other-pkg', '1.0.0'), null)
})

test('parseRepoUrl accepts public GitHub URLs and rejects others', () => {
  assert.deepEqual(parseRepoUrl('https://github.com/owner/repo'), { owner: 'owner', repo: 'repo' })
  assert.deepEqual(parseRepoUrl('https://github.com/owner/repo.git'), { owner: 'owner', repo: 'repo' })
  assert.deepEqual(parseRepoUrl('https://www.github.com/owner/repo/'), { owner: 'owner', repo: 'repo' })
  assert.ok(parseRepoUrl('').error)
  assert.ok(parseRepoUrl('not a url').error)
  assert.ok(parseRepoUrl('https://gitlab.com/owner/repo').error)
  assert.ok(parseRepoUrl('https://github.com/owner').error)
  assert.ok(parseRepoUrl('https://github.com/../repo').error)
})

test('classifyPath skips build folders, binaries, hidden files and large files', () => {
  assert.equal(classifyPath('src/app.js', 1000).skip, false)
  assert.equal(classifyPath('package-lock.json', 5000).skip, false)
  assert.match(classifyPath('node_modules/lodash/index.js', 1000).reason, /node_modules/)
  assert.match(classifyPath('dist/assets/app.js', 1000).reason, /dist/)
  assert.match(classifyPath('build/app.js', 1000).reason, /build/)
  assert.match(classifyPath('.next/server.js', 1000).reason, /\.next/)
  assert.match(classifyPath('public/logo.png', 1000).reason, /binary/)
  assert.match(classifyPath('docs/manual.pdf', 1000).reason, /binary/)
  assert.match(classifyPath('.env', 100).reason, /hidden/)
  assert.match(classifyPath('src/app.exe', 100).reason, /binary/)
  assert.equal(classifyPath('src/app.ts', 1000).skip, false)
  assert.match(classifyPath('big.js', LIMITS.maxFileBytes + 1).reason, /larger/)
  assert.equal(classifyPath('README', 100).skip, true)
})
