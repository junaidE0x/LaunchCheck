// Shared secret pattern. The same pattern is used to detect and to mask secrets.
export const SECRET_PATTERN = /(\b[\w-]*(?:api[_-]?key|secret|password|passwd|token|private[_-]?key)\b["']?\s*[:=]\s*(["'`]))((?:(?!\2).){4,})\2/i
export const MASK = '••••••••••'

// Key formats that are obvious on their own, even without a label.
const KEY_FORMATS = [
  /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}/g,
  /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
]
const BEARER_PATTERN = /\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi

const SECRET_WORD = /^[\w-]*(?:api[_-]?key|secret|password|passwd|token|private[_-]?key)$/i

// True when the keyword is a real label, not words inside a quoted sentence.
// Example false alarm: show ? 'Hide password' : 'Show password'
function isRealSecretLabel(text, start) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  let quote = null
  let open = -1
  for (let i = lineStart; i < start; i += 1) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') {
        i += 1
        continue
      }
      if (ch === quote) {
        quote = null
        open = -1
      }
    } else if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      open = i
    }
  }
  if (!quote) return true
  // A quoted word after "?" is a text choice such as show ? 'password' : 'text'.
  let before = open - 1
  while (before >= 0 && /\s/.test(text[before])) before -= 1
  if (before >= 0 && text[before] === '?') return false
  const close = text.indexOf(quote, start)
  if (close === -1) return true
  return SECRET_WORD.test(text.slice(open + 1, close).trim())
}

// Runs the replacer only on matches that look like a real label and value.
function replaceLabeledSecrets(text, replacer) {
  return text.replace(new RegExp(SECRET_PATTERN.source, 'gi'), (match, label, quote, value, offset, whole) => (
    isRealSecretLabel(whole, offset) ? replacer(match, label, quote) : match
  ))
}

export function hasHardcodedSecret(text) {
  let found = false
  replaceLabeledSecrets(String(text ?? ''), () => {
    found = true
    return ''
  })
  return found
}

export function maskSecrets(text) {
  let masked = String(text ?? '')
  // Label-based secrets such as API_KEY = "..." or "password": "..."
  masked = replaceLabeledSecrets(masked, (match, label, quote) => `${label}${MASK}${quote}`)
  // Bearer tokens: keep the word "Bearer", hide the token.
  masked = masked.replace(BEARER_PATTERN, `$1 ${MASK}`)
  // Well-known key formats.
  for (const pattern of KEY_FORMATS) {
    masked = masked.replace(pattern, MASK)
  }
  return masked
}

// Remove // and /* */ comments from one line while keeping string text.
function stripComments(line) {
  let out = ''
  let quote = null
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    const next = line[i + 1]
    if (quote) {
      out += ch
      if (ch === '\\' && i + 1 < line.length) {
        out += line[i + 1]
        i += 1
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      out += ch
      continue
    }
    if (ch === '/' && next === '/') {
      // Keep the "//" of a URL scheme, for example http://localhost.
      if (!/(?:https?|ftp):$/.test(out)) break
      out += '//'
      i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      const end = line.indexOf('*/', i + 2)
      if (end === -1) break
      i = end + 1
      out += ' '
      continue
    }
    out += ch
  }
  return out
}

// A right-hand side that is only a fixed string (or empty) is safe to show.
function isFixedString(rhs) {
  const value = rhs.trim()
  if (!value) return true
  const open = value[0]
  if (open !== '"' && open !== "'" && open !== '`') return false
  let i = 1
  while (i < value.length) {
    const ch = value[i]
    if (ch === '\\') {
      i += 2
      continue
    }
    if (ch === open) break
    i += 1
  }
  if (i >= value.length) return false
  const body = value.slice(1, i)
  if (open === '`' && body.includes('${')) return false
  const rest = value.slice(i + 1).trim()
  return rest === '' || rest.startsWith(';') || rest.startsWith(',') || rest.startsWith(')')
}

function hasDynamicInnerHtml(line) {
  const code = stripComments(line)
  const pattern = /\.innerHTML\s*(\+?=)(?!=)/gi
  let match
  while ((match = pattern.exec(code))) {
    if (match[1] === '=' && isFixedString(code.slice(pattern.lastIndex))) return false
    return true
  }
  return false
}

function isExemptHttpUrl(url) {
  const host = url.slice('http://'.length).split(/[/?#:]/)[0].toLowerCase()
  if (host === 'localhost' || host === '127.0.0.1') return true
  // XML / SVG namespace URLs live on www.w3.org.
  if (host === 'www.w3.org') return true
  return false
}

function hasUnsafeHttpLink(line) {
  const code = stripComments(line)
  const pattern = /\bhttp:\/\/[^\s"'`<>)]*/gi
  let match
  while ((match = pattern.exec(code))) {
    if (!isExemptHttpUrl(match[0])) return true
  }
  return false
}

export const RULES = [
  {
    id: 'hardcoded-secret',
    shortLabel: 'Hardcoded secrets',
    title: 'Hardcoded keys & passwords',
    description: 'Secrets written directly in your code can leak through version history, screenshots, or browser tools.',
    severity: 'danger',
    severityLabel: 'High risk',
    fix: 'Move the value to a protected environment variable or your hosting provider’s secret manager.',
    test(line) {
      return hasHardcodedSecret(stripComments(line))
    },
  },
  {
    id: 'eval',
    shortLabel: 'eval()',
    title: 'Code execution with eval',
    description: 'eval can turn untrusted text into running code, which makes it easy to execute something you never intended.',
    severity: 'danger',
    severityLabel: 'High risk',
    fix: 'Replace eval with a specific parser or a safe, allowlisted action for the input you expect.',
    test(line) {
      return /\beval\s*\(/i.test(stripComments(line))
    },
  },
  {
    id: 'inner-html',
    shortLabel: 'innerHTML',
    title: 'Unsafe innerHTML',
    description: 'Putting untrusted text into innerHTML can let someone inject markup or scripts into your page.',
    severity: 'warning',
    severityLabel: 'Review needed',
    fix: 'Use textContent for plain text, or sanitize HTML with a trusted allowlist before inserting it.',
    test(line) {
      return hasDynamicInnerHtml(line)
    },
  },
  {
    id: 'http-link',
    shortLabel: 'http://',
    title: 'Unencrypted HTTP link',
    description: 'HTTP sends information without encryption, so links and data can be read or changed in transit.',
    severity: 'warning',
    severityLabel: 'Review needed',
    fix: 'Change the link to HTTPS and confirm the destination supports an encrypted connection.',
    test(line) {
      return hasUnsafeHttpLink(line)
    },
  },
  {
    id: 'sensitive-storage',
    shortLabel: 'localStorage',
    title: 'Sensitive data in localStorage',
    description: 'Anything in localStorage is readable by scripts running on the page and can persist on a shared device.',
    severity: 'warning',
    severityLabel: 'Review needed',
    fix: 'Avoid storing secrets in localStorage. Prefer short-lived, protected cookies or a server-managed session.',
    test(line) {
      return /localStorage\s*\.\s*(?:setItem|getItem)\s*\(.*(?:token|password|secret|api[_-]?key|auth|session)/i.test(stripComments(line))
    },
  },
]

export const SAMPLE_CODE = `// A small example from an AI-generated dashboard
const API_KEY = "sk-test-7f91b2c4d5e6f7g8";
const endpoint = "http://api.example.dev/profile";

function renderGreeting(name) {
  const panel = document.querySelector("#greeting");
  panel.innerHTML = "Hello, " + name;
}

const savedToken = localStorage.getItem("authToken");
const result = eval(userProvidedFilter);

fetch(endpoint, {
  headers: { Authorization: "Bearer " + savedToken }
});`

export function getRule(id) {
  return RULES.find((rule) => rule.id === id)
}
