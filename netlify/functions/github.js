// Netlify Function: fetch text files from a public GitHub repository.
// Limits keep the scan fast and the function well inside Netlify's limits.

export const LIMITS = {
  maxFiles: 100,
  maxFileBytes: 100_000,
  maxTotalBytes: 2_000_000,
}

const SKIP_DIRS = new Set([
  'node_modules', 'bower_components', 'jspm_packages', 'dist', 'build', 'out', '.next', '.nuxt',
  'coverage', '.git', '.github', 'vendor', '.cache', '.venv', 'venv', 'target', '__pycache__',
  '.output', '.idea', '.vscode', '.parcel-cache', '.turbo', '.svelte-kit',
])

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'tiff', 'psd', 'ai', 'pdf', 'zip', 'gz', 'tgz',
  'bz2', 'xz', '7z', 'rar', 'tar', 'exe', 'dll', 'so', 'dylib', 'bin', 'class', 'jar', 'wasm', 'o',
  'a', 'woff', 'woff2', 'ttf', 'otf', 'eot', 'mp3', 'mp4', 'm4a', 'mov', 'avi', 'mkv', 'wav', 'ogg',
  'webm', 'flac', 'sqlite', 'db', 'psd', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'map',
])

const TEXT_EXTENSIONS = new Set([
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'html', 'htm', 'css', 'scss', 'sass', 'less', 'json',
  'jsonc', 'txt', 'md', 'mdx', 'vue', 'svelte', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'php', 'sh',
  'bash', 'yml', 'yaml', 'xml', 'svg', 'sql', 'toml', 'ini', 'conf',
])

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

export function parseRepoUrl(input) {
  const raw = String(input ?? '').trim()
  if (!raw) return { error: 'Enter a public GitHub repository URL.' }
  let url
  try {
    url = new URL(raw)
  } catch {
    return { error: 'That is not a valid URL. Use a URL like https://github.com/owner/repo.' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { error: 'Use an https://github.com/owner/repo URL.' }
  }
  const host = url.hostname.toLowerCase()
  if (host !== 'github.com' && host !== 'www.github.com') {
    return { error: 'Only public GitHub repository URLs are supported.' }
  }
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts.length < 2) {
    return { error: 'Use a repository URL like https://github.com/owner/repo.' }
  }
  let owner = parts[0]
  let repo = parts[1]
  if (repo.toLowerCase().endsWith('.git')) repo = repo.slice(0, -4)
  const validPart = /^[A-Za-z0-9_.-]+$/
  if (!validPart.test(owner) || !validPart.test(repo) || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    return { error: 'The owner or repository name is not valid.' }
  }
  return { owner, repo }
}

// Returns { skip: false } when the file should be fetched, or { skip: true, reason }.
export function classifyPath(path, size) {
  const segments = String(path || '').split('/')
  for (const segment of segments) {
    if (!segment) continue
    if (SKIP_DIRS.has(segment)) return { skip: true, reason: `inside skipped folder ${segment}/` }
    if (segment.startsWith('.')) return { skip: true, reason: 'hidden file or folder' }
  }
  const fileName = segments[segments.length - 1] || ''
  const dot = fileName.lastIndexOf('.')
  const extension = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : ''
  if (!extension) return { skip: true, reason: 'no file extension' }
  if (BINARY_EXTENSIONS.has(extension)) return { skip: true, reason: 'binary or media file' }
  if (!TEXT_EXTENSIONS.has(extension)) return { skip: true, reason: `file type .${extension} is not scanned` }
  if (typeof size === 'number' && size > LIMITS.maxFileBytes) {
    return { skip: true, reason: `larger than ${Math.round(LIMITS.maxFileBytes / 1000)} KB` }
  }
  return { skip: false }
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
  const results = new Array(items.length)
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await worker(items[index], index)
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

  const parsed = parseRepoUrl(body?.url)
  if (parsed.error) return json({ error: parsed.error }, 400)
  const { owner, repo } = parsed

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'LaunchCheck',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`

  let repoResponse
  try {
    repoResponse = await fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}`, { headers })
  } catch {
    return json({ error: 'Could not reach GitHub. Check your connection and try again.' }, 502)
  }
  if (repoResponse.status === 404) {
    return json({ error: 'Repository not found. Check the URL and make sure the repository is public.' }, 404)
  }
  if (repoResponse.status === 403 || repoResponse.status === 429) {
    return json({ error: 'GitHub rate limit reached. Wait a few minutes and try again. A GITHUB_TOKEN on the server raises the limit.' }, 429)
  }
  if (!repoResponse.ok) {
    return json({ error: `GitHub returned an error (${repoResponse.status}). Try again later.` }, 502)
  }

  let repoData
  try {
    repoData = await repoResponse.json()
  } catch {
    return json({ error: 'GitHub sent an unreadable response.' }, 502)
  }
  if (repoData.private) {
    return json({ error: 'That repository is private. Only public repositories can be scanned.' }, 400)
  }

  const branch = typeof repoData.default_branch === 'string' && repoData.default_branch ? repoData.default_branch : 'main'
  let treeData
  try {
    const treeResponse = await fetchWithTimeout(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers },
      45_000,
    )
    if (treeResponse.status === 403 || treeResponse.status === 429) {
      return json({ error: 'GitHub rate limit reached. Wait a few minutes and try again.' }, 429)
    }
    if (!treeResponse.ok) {
      return json({ error: `Could not read the repository file list (GitHub status ${treeResponse.status}).` }, 502)
    }
    treeData = await treeResponse.json()
  } catch {
    return json({ error: 'GitHub did not answer in time. Try again.' }, 504)
  }

  const entries = Array.isArray(treeData.tree) ? treeData.tree.filter((entry) => entry && entry.type === 'blob') : []
  const skipped = []
  const candidates = []

  entries.forEach((entry) => {
    const result = classifyPath(entry.path, entry.size)
    if (result.skip) skipped.push({ path: entry.path, reason: result.reason })
    else candidates.push(entry)
  })

  // Check package-lock.json first, then sort the rest by path.
  candidates.sort((a, b) => {
    if (a.path === 'package-lock.json' && b.path !== 'package-lock.json') return -1
    if (b.path === 'package-lock.json' && a.path !== 'package-lock.json') return 1
    return a.path.localeCompare(b.path)
  })

  if (candidates.length > LIMITS.maxFiles) {
    candidates.slice(LIMITS.maxFiles).forEach((entry) => {
      skipped.push({ path: entry.path, reason: `file limit reached (${LIMITS.maxFiles} files)` })
    })
    candidates.length = LIMITS.maxFiles
  }

  const branchPath = branch.split('/').map(encodeURIComponent).join('/')
  let totalBytes = 0

  const fetched = await mapWithConcurrency(candidates, 6, async (entry) => {
    if (totalBytes > LIMITS.maxTotalBytes) {
      return { skipped: { path: entry.path, reason: 'total size limit reached' } }
    }
    const encodedPath = entry.path.split('/').map(encodeURIComponent).join('/')
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branchPath}/${encodedPath}`
    try {
      const response = await fetchWithTimeout(rawUrl, { headers: { 'User-Agent': 'LaunchCheck' } }, 15_000)
      if (!response.ok) {
        return { skipped: { path: entry.path, reason: `download failed (HTTP ${response.status})` } }
      }
      const buffer = await response.arrayBuffer()
      if (buffer.byteLength > LIMITS.maxFileBytes) {
        return { skipped: { path: entry.path, reason: `larger than ${Math.round(LIMITS.maxFileBytes / 1000)} KB` } }
      }
      if (totalBytes + buffer.byteLength > LIMITS.maxTotalBytes) {
        return { skipped: { path: entry.path, reason: 'total size limit reached' } }
      }
      totalBytes += buffer.byteLength
      const content = new TextDecoder('utf-8').decode(buffer)
      if (content.includes('\u0000')) {
        return { skipped: { path: entry.path, reason: 'binary content' } }
      }
      return { file: { path: entry.path, content } }
    } catch {
      return { skipped: { path: entry.path, reason: 'download failed or timed out' } }
    }
  })

  const files = []
  fetched.forEach((result) => {
    if (result.file) files.push(result.file)
    else if (result.skipped) skipped.push(result.skipped)
  })

  return json({
    repo: {
      owner,
      name: repo,
      branch,
      url: `https://github.com/${owner}/${repo}`,
    },
    files,
    skipped: skipped.slice(0, 200),
    skippedCount: skipped.length,
    truncated: Boolean(treeData.truncated),
    limits: LIMITS,
  })
}
