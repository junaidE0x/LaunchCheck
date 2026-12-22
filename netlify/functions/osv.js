// Netlify Function: check exact npm package versions with the OSV API.
import { pickFixedVersion } from '../../lib/dependencies.js'

const MAX_PACKAGES = 300
const MAX_VULN_DETAILS = 60
const PACKAGE_NAME = /^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+$/

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15_000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Map()
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next
      next += 1
      const item = items[index]
      results.set(item, await worker(item))
    }
  })
  await Promise.all(runners)
  return results
}

export default async function handler(request) {
  if (request.method !== 'POST') return json({ error: 'Use POST with a JSON body.' }, 405)

  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'The request body is not valid JSON.' }, 400)
  }

  const input = Array.isArray(body?.packages) ? body.packages : []
  if (!input.length) return json({ error: 'No packages were sent for checking.' }, 400)
  if (input.length > MAX_PACKAGES) {
    return json({ error: `Too many packages. The limit is ${MAX_PACKAGES} per check.` }, 400)
  }

  const packages = input
    .map((pkg) => ({ name: String(pkg?.name ?? '').trim(), version: String(pkg?.version ?? '').trim() }))
    .filter((pkg) => PACKAGE_NAME.test(pkg.name) && /^[0-9A-Za-z.+_-]+$/.test(pkg.version))

  if (!packages.length) return json({ error: 'No valid package name and version pairs were sent.' }, 400)

  let batchData
  try {
    const response = await fetchWithTimeout('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queries: packages.map((pkg) => ({ package: { ecosystem: 'npm', name: pkg.name }, version: pkg.version })),
      }),
    })
    if (!response.ok) {
      return json({ error: `The OSV service returned an error (${response.status}). Try again later.` }, 502)
    }
    batchData = await response.json()
  } catch {
    return json({ error: 'Could not reach the OSV service. Try again later.' }, 502)
  }

  const results = Array.isArray(batchData.results) ? batchData.results : []
  const vulnerabilityIds = new Set()
  results.forEach((result) => {
    ;(result?.vulns || []).forEach((vuln) => {
      if (vuln && typeof vuln.id === 'string') vulnerabilityIds.add(vuln.id)
    })
  })

  const detailIds = [...vulnerabilityIds].slice(0, MAX_VULN_DETAILS)
  const details = await mapWithConcurrency(detailIds, 5, async (id) => {
    try {
      const response = await fetchWithTimeout(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`)
      if (!response.ok) return null
      return await response.json()
    } catch {
      return null
    }
  })

  const report = packages.map((pkg, index) => {
    const vulns = results[index]?.vulns || []
    const issues = vulns.map((vuln) => {
      const id = typeof vuln.id === 'string' ? vuln.id : 'Unknown'
      const detail = details.get(id) || null
      const rawSummary = detail?.summary || detail?.details || ''
      const summary = String(rawSummary).split('\n')[0].trim().slice(0, 220) || 'Known vulnerability'
      return {
        id,
        summary,
        fixed: detail ? pickFixedVersion(detail, pkg.name, pkg.version) : null,
      }
    })
    return { package: pkg.name, version: pkg.version, issues }
  })

  return json({ results: report })
}
