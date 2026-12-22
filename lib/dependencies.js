// Shared helpers for package-lock.json and OSV results.

export function parseLockfile(text) {
  let data
  try {
    data = JSON.parse(String(text ?? ''))
  } catch {
    return { packages: [], error: 'package-lock.json is not valid JSON.' }
  }
  if (!data || typeof data !== 'object') {
    return { packages: [], error: 'package-lock.json is not readable.' }
  }

  const seen = new Map()
  const add = (name, version) => {
    if (!name || typeof version !== 'string' || !version) return
    // Skip local links and git URLs: they have no exact npm version to check.
    if (/^(?:file:|link:|git\+|github:|https?:|workspace:)/i.test(version)) return
    const key = `${name}@${version}`
    if (!seen.has(key)) seen.set(key, { name, version })
  }

  if (data.packages && typeof data.packages === 'object') {
    // lockfileVersion 2 and 3
    Object.entries(data.packages).forEach(([key, info]) => {
      if (!key || !info || typeof info !== 'object' || info.link) return
      const marker = key.lastIndexOf('node_modules/')
      if (marker === -1) return
      const name = key.slice(marker + 'node_modules/'.length)
      if (name) add(name, info.version)
    })
  } else if (data.dependencies && typeof data.dependencies === 'object') {
    // lockfileVersion 1
    const walk = (dependencies) => {
      Object.entries(dependencies || {}).forEach(([name, info]) => {
        if (!info || typeof info !== 'object') return
        add(name, info.version)
        if (info.dependencies) walk(info.dependencies)
      })
    }
    walk(data.dependencies)
  }

  const packages = [...seen.values()]
  if (!packages.length) {
    return { packages, error: 'No exact package versions were found in package-lock.json.' }
  }
  return { packages, lockfileVersion: data.lockfileVersion ?? null }
}

function parseVersion(value) {
  const clean = String(value ?? '').trim().replace(/^v/i, '')
  const [core, pre = ''] = clean.split('-')
  const numbers = core.split('+')[0].split('.').map((part) => Number.parseInt(part, 10) || 0)
  return { numbers: [numbers[0] || 0, numbers[1] || 0, numbers[2] || 0], pre }
}

export function compareVersions(a, b) {
  const left = parseVersion(a)
  const right = parseVersion(b)
  for (let i = 0; i < 3; i += 1) {
    if (left.numbers[i] !== right.numbers[i]) return left.numbers[i] - right.numbers[i]
  }
  if (left.pre === right.pre) return 0
  if (!left.pre) return 1
  if (!right.pre) return -1
  return left.pre < right.pre ? -1 : 1
}

// Find the lowest fixed version that is newer than the installed version.
export function pickFixedVersion(vuln, packageName, currentVersion) {
  if (!vuln || !Array.isArray(vuln.affected)) return null
  const candidates = []
  vuln.affected.forEach((affected) => {
    const pkg = affected?.package || {}
    if (pkg.ecosystem && String(pkg.ecosystem).toLowerCase() !== 'npm') return
    if (pkg.name && packageName && String(pkg.name).toLowerCase() !== String(packageName).toLowerCase()) return
    ;(affected.ranges || []).forEach((range) => {
      ;(range.events || []).forEach((event) => {
        if (event && typeof event.fixed === 'string' && event.fixed) candidates.push(event.fixed)
      })
    })
  })
  if (!candidates.length) return null
  const newer = candidates.filter((version) => compareVersions(version, currentVersion) > 0)
  const pool = newer.length ? newer : candidates
  return pool.sort(compareVersions)[0]
}
