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
      return /\b(?:api[_-]?key|secret|password|passwd|token|access[_-]?token|private[_-]?key)\b\s*[:=]\s*([\'"`])([^\'"`]{4,})\1/i.test(line)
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
      return /\beval\s*\(/i.test(line)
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
      return /\.innerHTML\s*(?:\+?=)/i.test(line)
    },
  },
  {
    id: 'http-link',
    shortLabel: 'http://',
    title: 'Unencrypted HTTP link',
    description: 'HTTP sends information without encryption, so links and data can be read or changed in transit.',
    severity: 'warning',
    severityLabel: 'Review needed',
    fix: 'Change the link to HTTPS and confirm the destination supports a secure connection.',
    test(line) {
      return /\bhttp:\/\//i.test(line)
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
      return /localStorage\s*\.\s*(?:setItem|getItem)\s*\(.*(?:token|password|secret|api[_-]?key|auth|session)/i.test(line)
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

export function maskSecrets(text) {
  return text.replace(/(\b(?:api[_-]?key|secret|password|passwd|token|access[_-]?token|private[_-]?key)\b\s*[:=]\s*[\'"`])[^\'"`]+([\'"`])/gi, '$1••••••••••$2')
}

export function getRule(id) {
  return RULES.find((rule) => rule.id === id)
}
