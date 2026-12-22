import './style.css'
import { RULES, SAMPLE_CODE, getRule, maskSecrets } from './rules.js'

const app = document.querySelector('#app')

app.innerHTML = `
  <header class="site-header">
    <a class="brand" href="#top" aria-label="LaunchCheck home">
      <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
      <span>Launch<span>Check</span></span>
    </a>
    <nav class="main-nav" aria-label="Main navigation">
      <a href="#how-it-works">How it works</a>
      <a href="#what-we-check">What we check</a>
    </nav>
    <div class="header-meta"><span class="online-dot"></span> Browser-only scan</div>
  </header>

  <main id="top">
    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow"><span class="eyebrow-line"></span> Pre-launch inspection desk</p>
        <h1 id="hero-title">Check your code<br /><em>before the world does.</em></h1>
        <p class="hero-intro">A quick second pair of eyes for code built with AI. Find the common security mistakes that are easy to miss before they meet real users.</p>
        <div class="hero-proof">
          <span class="proof-icon" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="M10 2.5 16.5 5v4.3c0 3.8-2.6 6.8-6.5 8.2-3.9-1.4-6.5-4.4-6.5-8.2V5L10 2.5Z" stroke="currentColor" stroke-width="1.5"/><path d="m7.1 10 1.9 1.9 3.9-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          <span><strong>Private by design.</strong> Nothing leaves this browser.</span>
        </div>
      </div>
      <div class="hero-side-note" aria-label="Scan summary">
        <span class="note-number">05</span>
        <span class="note-rule"></span>
        <span>common<br />checks</span>
      </div>
    </section>

    <section class="workspace wrap" aria-label="LaunchCheck scanner">
      <div class="workspace-topline">
        <div class="section-kicker"><span class="kicker-dot"></span> Inspection workspace</div>
        <div class="workspace-status" id="privacy-status"><span class="lock-icon" aria-hidden="true">▣</span> local processing only</div>
      </div>
      <div class="workspace-grid">
        <section class="panel editor-panel" aria-labelledby="editor-title">
          <div class="panel-heading">
            <div>
              <p class="panel-label">01 / Input</p>
              <h2 id="editor-title">Your code</h2>
            </div>
            <span class="file-chip" id="file-name">untitled.js</span>
          </div>
          <div class="editor-toolbar">
            <label class="drop-zone" for="file-input" tabindex="0">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 14v3.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Drop a file or <strong>browse</strong></span>
              <input id="file-input" type="file" accept=".js,.jsx,.ts,.tsx,.html,.css,.json,.txt" />
            </label>
            <button class="text-button" id="sample-button" type="button">Try sample code <span aria-hidden="true">↗</span></button>
          </div>
          <div class="editor-shell" id="editor-shell">
            <div class="scan-beam" aria-hidden="true"></div>
            <div class="line-highlights" id="line-highlights" aria-hidden="true"></div>
            <div class="line-numbers" id="line-numbers" aria-hidden="true"></div>
            <textarea id="code-input" class="code-input" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Code to inspect" placeholder="Paste your JavaScript here to begin..."></textarea>
            <div class="editor-footer"><span id="line-count">0 lines</span><span>JavaScript / plain text</span></div>
          </div>
          <div class="editor-actions">
            <button class="secondary-button" id="clear-button" type="button">Clear</button>
            <button class="primary-button scan-button" id="scan-button" type="button"><span class="scan-button-icon" aria-hidden="true"></span><span id="scan-label">Scan code</span><span class="button-arrow" aria-hidden="true">→</span></button>
          </div>
          <p class="input-message" id="input-message" role="status" aria-live="polite"></p>
        </section>

        <section class="panel report-panel" aria-labelledby="report-title" aria-live="polite">
          <div class="panel-heading report-heading">
            <div>
              <p class="panel-label">02 / Findings</p>
              <h2 id="report-title">Inspection report</h2>
            </div>
            <span class="score-badge" id="score-badge">— / 100</span>
          </div>
          <div class="report-status report-empty" id="report-status">
            <div class="status-stamp empty-stamp"><span class="stamp-ring"></span><span id="status-title">Ready when you are</span></div>
            <p id="status-description">Paste code or try the sample, then run a scan to see what deserves a closer look.</p>
          </div>
          <div class="report-summary" id="report-summary" hidden></div>
          <div class="issue-list" id="issue-list"></div>
          <div class="report-footer" id="report-footer" hidden><span class="footer-check" aria-hidden="true">✓</span><span>Each finding includes a plain-language next step.</span></div>
        </section>
      </div>
      <p class="scan-disclaimer"><span aria-hidden="true">i</span> LaunchCheck looks for common patterns, not every possible vulnerability. Always review important code with a security professional.</p>
    </section>

    <section class="how-section wrap" id="how-it-works" aria-labelledby="how-title">
      <div class="section-intro"><p class="eyebrow"><span class="eyebrow-line"></span> A calmer way to check</p><h2 id="how-title">From first draft<br /><em>to ready enough.</em></h2></div>
      <div class="steps-grid">
        <article class="step-card"><span class="step-number">01</span><div class="step-icon icon-paste" aria-hidden="true"><span></span><span></span><span></span></div><h3>Paste</h3><p>Bring the code your AI tool helped you create. No account or upload required.</p></article>
        <article class="step-card"><span class="step-number">02</span><div class="step-icon icon-scan" aria-hidden="true"><span></span><span></span><span></span></div><h3>Scan</h3><p>Watch the inspection beam trace each line for five common risk patterns.</p></article>
        <article class="step-card"><span class="step-number">03</span><div class="step-icon icon-fix" aria-hidden="true"><span></span><span></span><span></span></div><h3>Fix</h3><p>Jump straight to each finding and copy a plain-language prompt for your AI tool.</p></article>
      </div>
    </section>

    <section class="checks-section wrap" id="what-we-check" aria-labelledby="checks-title">
      <div class="checks-header"><div><p class="eyebrow"><span class="eyebrow-line"></span> The inspection list</p><h2 id="checks-title">What we check.</h2></div><p>Focused on the mistakes that show up most often in fast, AI-assisted builds.</p></div>
      <div class="rules-list" id="rules-list"></div>
    </section>
  </main>

  <footer class="site-footer wrap"><a class="brand footer-brand" href="#top"><span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span><span>Launch<span>Check</span></span></a><p>Common checks only. No tool can guarantee security.</p><span class="footer-year">LC / 2026</span></footer>
`

const codeInput = document.querySelector('#code-input')
const lineNumbers = document.querySelector('#line-numbers')
const lineHighlights = document.querySelector('#line-highlights')
const editorShell = document.querySelector('#editor-shell')
const scanButton = document.querySelector('#scan-button')
const scanLabel = document.querySelector('#scan-label')
const clearButton = document.querySelector('#clear-button')
const sampleButton = document.querySelector('#sample-button')
const fileInput = document.querySelector('#file-input')
const fileName = document.querySelector('#file-name')
const lineCount = document.querySelector('#line-count')
const inputMessage = document.querySelector('#input-message')
const reportStatus = document.querySelector('#report-status')
const reportSummary = document.querySelector('#report-summary')
const issueList = document.querySelector('#issue-list')
const reportFooter = document.querySelector('#report-footer')
const scoreBadge = document.querySelector('#score-badge')
const statusTitle = document.querySelector('#status-title')
const statusDescription = document.querySelector('#status-description')
const rulesList = document.querySelector('#rules-list')

let findings = []
let revealedFindingIds = new Set()
let scanTimer = null
let finishTimer = null
let focusedLine = null

function createElement(tag, className, text) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

function getLines() {
  return codeInput.value.split('\n')
}

function updateEditor() {
  const lines = getLines()
  lineNumbers.replaceChildren()
  lineHighlights.replaceChildren()
  lines.forEach((line, index) => {
    lineNumbers.append(createElement('span', '', String(index + 1).padStart(2, '0')))
    const lineElement = createElement('div', 'code-line')
    if (focusedLine === index + 1) lineElement.classList.add('line-focused')
    if (findings.some((finding) => finding.line === index + 1 && revealedFindingIds.has(finding.id))) lineElement.classList.add('line-flagged')
    lineElement.append(createElement('span', 'line-code', line || ' '))
    lineHighlights.append(lineElement)
  })
  lineCount.textContent = `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`
  syncEditorScroll()
}

function syncEditorScroll() {
  lineNumbers.style.transform = `translateY(-${codeInput.scrollTop}px)`
  lineHighlights.style.transform = `translateY(-${codeInput.scrollTop}px)`
}

function setInputMessage(message, type = '') {
  inputMessage.textContent = message
  inputMessage.className = `input-message${type ? ` ${type}` : ''}`
}

function resetReport(message = 'Paste code or try the sample, then run a scan to see what deserves a closer look.') {
  findings = []
  revealedFindingIds = new Set()
  focusedLine = null
  reportStatus.hidden = false
  reportStatus.className = 'report-status report-empty'
  reportSummary.hidden = true
  issueList.replaceChildren()
  reportFooter.hidden = true
  scoreBadge.textContent = '— / 100'
  statusTitle.textContent = 'Ready when you are'
  statusDescription.textContent = message
  editorShell.classList.remove('is-scanning')
  updateEditor()
}

function scanCode(source) {
  return source.split('\n').flatMap((line, lineIndex) => RULES.flatMap((rule) => rule.test(line) ? [{
    id: `${rule.id}-${lineIndex + 1}`,
    ruleId: rule.id,
    line: lineIndex + 1,
    source: line,
  }] : []))
}

function calculateScore(issues) {
  const weights = { danger: 20, warning: 10 }
  const total = issues.reduce((score, finding) => score + weights[getRule(finding.ruleId).severity], 0)
  return Math.max(0, 100 - total)
}

function renderStatus(complete = false) {
  const visibleFindings = findings.filter((finding) => revealedFindingIds.has(finding.id))
  const score = calculateScore(visibleFindings)
  scoreBadge.textContent = `${score} / 100`
  reportStatus.hidden = false
  reportStatus.className = `report-status ${visibleFindings.length ? 'report-hold' : complete ? 'report-clear' : 'report-empty'}`
  const stamp = reportStatus.querySelector('.status-stamp')
  stamp.className = `status-stamp ${visibleFindings.length ? 'hold-stamp' : complete ? 'clear-stamp' : 'empty-stamp'}`
  if (visibleFindings.length) {
    statusTitle.textContent = 'Hold'
    statusDescription.textContent = `${visibleFindings.length} ${visibleFindings.length === 1 ? 'common issue needs' : 'common issues need'} your attention before publishing.`
  } else if (complete) {
    statusTitle.textContent = 'No common issues found'
    statusDescription.textContent = 'This code passed the five patterns in the LaunchCheck inspection list.'
  }
  reportSummary.hidden = !complete && !visibleFindings.length
  reportSummary.replaceChildren()
  if (complete || visibleFindings.length) {
    reportSummary.append(createElement('span', 'summary-count', `${visibleFindings.length} ${visibleFindings.length === 1 ? 'finding' : 'findings'}`))
    reportSummary.append(createElement('span', 'summary-rule', complete ? 'inspection complete' : 'inspection in progress'))
  }
}

function renderIssue(finding) {
  const rule = getRule(finding.ruleId)
  const card = createElement('article', `issue-card severity-${rule.severity}`)
  card.dataset.issueId = finding.id
  const top = createElement('div', 'issue-top')
  const issueButton = createElement('button', 'issue-jump', `Line ${finding.line}`)
  issueButton.type = 'button'
  issueButton.dataset.line = String(finding.line)
  issueButton.setAttribute('aria-label', `Jump to line ${finding.line}`)
  top.append(issueButton)
  const severity = createElement('span', 'severity-label', rule.severityLabel)
  top.append(severity)
  const title = createElement('h3', 'issue-title', rule.title)
  const explanation = createElement('p', 'issue-explanation', rule.description)
  const fix = createElement('p', 'issue-fix')
  fix.append(createElement('strong', '', 'Next step: '), rule.fix)
  const actions = createElement('div', 'issue-actions')
  const promptButton = createElement('button', 'prompt-button', 'Copy fix prompt')
  promptButton.type = 'button'
  promptButton.dataset.promptId = finding.id
  const copyIcon = createElement('span', 'copy-icon', '▣')
  copyIcon.setAttribute('aria-hidden', 'true')
  promptButton.prepend(copyIcon)
  actions.append(promptButton)
  card.append(top, title, explanation, fix, actions)
  return card
}

function renderIssues() {
  issueList.replaceChildren()
  findings.filter((finding) => revealedFindingIds.has(finding.id)).forEach((finding) => issueList.append(renderIssue(finding)))
  reportFooter.hidden = !revealedFindingIds.size
}

function startScan() {
  if (scanTimer) window.clearInterval(scanTimer)
  if (finishTimer) window.clearTimeout(finishTimer)
  finishTimer = null
  if (!codeInput.value.trim()) {
    setInputMessage('Add some code first. Nothing is sent or saved when you scan.', 'message-error')
    codeInput.focus()
    return
  }
  setInputMessage('Scanning each line in your browser…', 'message-active')
  findings = scanCode(codeInput.value)
  revealedFindingIds = new Set()
  focusedLine = null
  renderStatus(false)
  renderIssues()
  editorShell.classList.add('is-scanning')
  scanButton.disabled = true
  scanLabel.textContent = 'Inspecting…'
  const lineTotal = getLines().length
  let currentLine = 0
  scanTimer = window.setInterval(() => {
    currentLine += 1
    editorShell.style.setProperty('--scan-progress', `${(currentLine / lineTotal) * 100}%`)
    findings.filter((finding) => finding.line === currentLine).forEach((finding) => revealedFindingIds.add(finding.id))
    updateEditor()
    renderStatus(false)
    renderIssues()
    if (currentLine >= lineTotal) {
      window.clearInterval(scanTimer)
      scanTimer = null
      finishTimer = window.setTimeout(() => {
        finishTimer = null
        finishScan()
      }, 180)
    }
  }, Math.max(18, Math.min(42, 1100 / lineTotal)))
}

function finishScan() {
  editorShell.classList.remove('is-scanning')
  scanButton.disabled = false
  scanLabel.textContent = 'Scan again'
  setInputMessage(findings.length ? 'Inspection complete. Review the marked lines below.' : 'Inspection complete. No matching patterns found.', findings.length ? 'message-warning' : 'message-success')
  renderStatus(true)
  renderIssues()
}

function jumpToLine(line) {
  const lines = getLines()
  const start = lines.slice(0, line - 1).reduce((total, current) => total + current.length + 1, 0)
  const end = start + (lines[line - 1] || '').length
  focusedLine = line
  codeInput.focus()
  codeInput.setSelectionRange(start, end)
  const lineHeight = 24
  codeInput.scrollTop = Math.max(0, (line - 3) * lineHeight)
  updateEditor()
}

function promptFor(finding) {
  const rule = getRule(finding.ruleId)
  const safeSource = maskSecrets(finding.source).trim().slice(0, 140)
  return `I am fixing a security issue on line ${finding.line}. ${rule.title}: ${rule.description} ${rule.fix} The line begins with: ${safeSource}`
}

async function copyPrompt(button, finding) {
  const text = promptFor(finding)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const fallback = document.createElement('textarea')
    fallback.value = text
    fallback.setAttribute('readonly', '')
    fallback.style.position = 'fixed'
    fallback.style.opacity = '0'
    document.body.append(fallback)
    fallback.select()
    document.execCommand('copy')
    fallback.remove()
  }
  const original = button.lastChild
  button.lastChild.textContent = ' Copied'
  window.setTimeout(() => { original.textContent = ' Copy fix prompt' }, 1800)
}

function showFile(file) {
  if (!file) return
  if (file.size > 250000) {
    setInputMessage('That file is over 250 KB. Paste a smaller section to keep this scan quick and private.', 'message-error')
    return
  }
  const reader = new FileReader()
  reader.addEventListener('load', () => {
    codeInput.value = String(reader.result || '')
    fileName.textContent = file.name
    resetReport('File loaded locally. Run a scan when you are ready.')
    updateEditor()
    setInputMessage('File loaded locally. It has not been uploaded.', 'message-success')
  })
  reader.addEventListener('error', () => setInputMessage('That file could not be read. Try pasting the code instead.', 'message-error'))
  reader.readAsText(file)
}

function renderRules() {
  RULES.forEach((rule, index) => {
    const item = createElement('details', 'rule-item')
    const summary = createElement('summary')
    const number = createElement('span', 'rule-number', String(index + 1).padStart(2, '0'))
    const ruleName = createElement('span', 'rule-name', rule.title)
    const pill = createElement('span', `rule-pill ${rule.severity}`, rule.severityLabel)
    const chevron = createElement('span', 'rule-chevron', '+')
    chevron.setAttribute('aria-hidden', 'true')
    summary.append(number, ruleName, pill, chevron)
    const body = createElement('div', 'rule-body')
    body.append(createElement('p', '', rule.description), createElement('p', 'rule-fix-copy', `Best next step: ${rule.fix}`))
    item.append(summary, body)
    rulesList.append(item)
  })
}

codeInput.addEventListener('input', () => {
  if (scanTimer) window.clearInterval(scanTimer)
  if (finishTimer) window.clearTimeout(finishTimer)
  scanTimer = null
  finishTimer = null
  scanButton.disabled = false
  scanLabel.textContent = 'Scan code'
  editorShell.classList.remove('is-scanning')
  if (!codeInput.value) fileName.textContent = 'untitled.js'
  resetReport('Code changed. Run a fresh scan to update the report.')
  updateEditor()
})
codeInput.addEventListener('scroll', syncEditorScroll)
scanButton.addEventListener('click', startScan)
clearButton.addEventListener('click', () => {
  if (scanTimer) window.clearInterval(scanTimer)
  if (finishTimer) window.clearTimeout(finishTimer)
  scanTimer = null
  finishTimer = null
  scanButton.disabled = false
  scanLabel.textContent = 'Scan code'
  codeInput.value = ''
  fileName.textContent = 'untitled.js'
  resetReport()
  setInputMessage('Editor cleared. Your code was only held in this page.', 'message-active')
  codeInput.focus()
})
sampleButton.addEventListener('click', () => {
  codeInput.value = SAMPLE_CODE
  fileName.textContent = 'sample-dashboard.js'
  resetReport('Sample loaded. Run the scan to see five intentionally fake findings.')
  setInputMessage('Sample loaded. The values are fake and stay in this browser.', 'message-active')
  updateEditor()
  codeInput.focus()
})
fileInput.addEventListener('change', (event) => showFile(event.target.files[0]))
editorShell.addEventListener('dragover', (event) => {
  event.preventDefault()
  editorShell.classList.add('is-dragging')
})
editorShell.addEventListener('dragleave', () => editorShell.classList.remove('is-dragging'))
editorShell.addEventListener('drop', (event) => {
  event.preventDefault()
  editorShell.classList.remove('is-dragging')
  showFile(event.dataTransfer.files[0])
})
document.addEventListener('click', (event) => {
  const issueButton = event.target.closest('.issue-jump')
  if (issueButton) jumpToLine(Number(issueButton.dataset.line))
  const promptButton = event.target.closest('.prompt-button')
  if (promptButton) {
    const finding = findings.find((item) => item.id === promptButton.dataset.promptId)
    if (finding) copyPrompt(promptButton, finding)
  }
})

document.querySelector('.drop-zone').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    fileInput.click()
  }
})

renderRules()
codeInput.value = SAMPLE_CODE
fileName.textContent = 'sample-dashboard.js'
resetReport('Sample code is ready. Run the scan to see how the report works.')
setInputMessage('Sample loaded. The values are fake and stay in this browser.', 'message-active')
updateEditor()
