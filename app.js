import './style.css'
import { RULES, SAMPLE_CODE, getRule, maskSecrets } from './rules.js'
import { scanText, scanFiles, scoreFindings } from './scanner.js'
import { parseLockfile } from './lib/dependencies.js'

const app = document.querySelector('#app')

app.innerHTML = `
  <header class="site-header">
    <a class="brand" href="#top" aria-label="LaunchCheck home">
      <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="brand-word">LaunchCheck</span>
    </a>
    <nav class="main-nav" aria-label="Main navigation">
      <a href="#how-it-works">How it works</a>
      <a href="#what-we-check">What we check</a>
    </nav>
    <div class="header-meta"><span class="online-dot"></span> Scans run in your browser</div>
  </header>

  <main id="top">
    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="hero-copy">
        <h1 id="hero-title">Check your code <span class="hero-line">before the world does.</span></h1>
        <div class="hero-bottom">
          <p class="hero-intro">A quick second pair of eyes for code built with AI. Find the common security mistakes that are easy to miss before they meet real users.</p>
          <p class="hero-proof">
            <span class="proof-icon" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="M10 2.5 16.5 5v4.3c0 3.8-2.6 6.8-6.5 8.2-3.9-1.4-6.5-4.4-6.5-8.2V5L10 2.5Z" stroke="currentColor" stroke-width="1.5"/><path d="m7.1 10 1.9 1.9 3.9-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
            <span><strong>Code scans stay on your device.</strong> Your code is not uploaded. Only a GitHub URL, dependency versions, or a masked snippet go to our server, and only when you ask for that check.</span>
          </p>
        </div>
      </div>
      <aside class="data-docket" aria-label="What leaves your browser">
        <p class="docket-title">What leaves your browser</p>
        <dl class="docket-list">
          <div><dt>Code and file scans</dt><dd>Nothing. They run in this browser.</dd></div>
          <div><dt>Public GitHub repo</dt><dd>The repo URL goes to our server, which asks GitHub for the files.</dd></div>
          <div><dt>Dependency check</dt><dd>Only package names and versions go to the OSV database, through our server.</dd></div>
          <div><dt>Explain with AI</dt><dd>One short line with secrets masked, plus the rule name, goes to Google Gemini.</dd></div>
        </dl>
      </aside>
    </section>

    <section class="workspace wrap" aria-label="LaunchCheck scanner">
      <div class="workspace-topline">
        <h2 class="workspace-title">Run a check</h2>
        <p class="workspace-status" id="privacy-status"><svg class="lock-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.4"/></svg> Code scans stay in this browser</p>
      </div>
      <div class="workspace-grid">
        <section class="panel editor-panel" aria-labelledby="editor-title">
          <div class="panel-heading">
            <h2 id="editor-title">Your code</h2>
            <span class="file-chip" id="file-name">untitled.js</span>
          </div>
          <div class="editor-toolbar">
            <label class="drop-zone" for="file-input" tabindex="0">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 14v3.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Drop a file or <strong>browse</strong></span>
              <input id="file-input" type="file" accept=".js,.jsx,.ts,.tsx,.html,.css,.json,.txt" />
            </label>
            <button class="text-button" id="sample-button" type="button">Try sample code</button>
          </div>
          <div class="repo-row">
            <label class="repo-label" for="repo-url">Scan a public GitHub repo</label>
            <div class="repo-input-row">
              <input id="repo-url" class="repo-input" type="url" inputmode="url" spellcheck="false" autocomplete="off" placeholder="https://github.com/owner/repo" aria-label="Public GitHub repository URL" />
              <button class="secondary-button repo-button" id="repo-button" type="button">Fetch repo</button>
            </div>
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
            <button class="primary-button scan-button" id="scan-button" type="button"><span class="scan-button-icon" aria-hidden="true"></span><span id="scan-label">Scan code</span></button>
          </div>
          <p class="input-message" id="input-message" role="status" aria-live="polite"></p>
        </section>

        <section class="panel report-panel" aria-labelledby="report-title" aria-live="polite">
          <div class="panel-heading report-heading">
            <h2 id="report-title">Inspection report</h2>
            <span class="score-badge" id="score-badge">— / 100</span>
          </div>
          <div class="report-status report-empty" id="report-status">
            <div class="status-stamp empty-stamp"><span class="stamp-ring"></span><span id="status-title">Ready when you are</span></div>
            <p id="status-description">Paste code or try the sample, then run a scan to see what deserves a closer look.</p>
          </div>
          <div class="report-summary" id="report-summary" hidden></div>
          <div class="issue-list" id="issue-list"></div>
          <div class="scan-details" id="scan-details" hidden></div>
          <div class="dependency-report" id="dependency-report" hidden></div>
          <div class="report-footer" id="report-footer" hidden><span class="footer-check" aria-hidden="true">✓</span><span>Each finding includes a plain-language next step.</span></div>
        </section>
      </div>
      <p class="scan-disclaimer"><span aria-hidden="true">i</span> LaunchCheck looks for common patterns and known package issues, not every possible vulnerability. A clear report does not mean your code is secure. Always review important code with a security professional.</p>
    </section>

    <section class="how-section wrap" id="how-it-works" aria-labelledby="how-title">
      <div class="section-intro"><h2 id="how-title">From first draft to ready enough.</h2><p class="section-note">Three short steps. No account and no setup.</p></div>
      <div class="steps-grid">
        <article class="step-card"><span class="step-number">01</span><div class="step-icon icon-paste" aria-hidden="true"><span></span><span></span><span></span></div><h3>Paste</h3><p>Paste code, drop a file, or enter a public GitHub repo URL. No account is needed.</p></article>
        <article class="step-card"><span class="step-number">02</span><div class="step-icon icon-scan" aria-hidden="true"><span></span><span></span><span></span></div><h3>Scan</h3><p>Watch the beam trace the code for common risk patterns. With a lock file, exact package versions are also checked against OSV.</p></article>
        <article class="step-card"><span class="step-number">03</span><div class="step-icon icon-fix" aria-hidden="true"><span></span><span></span><span></span></div><h3>Fix</h3><p>Jump straight to each finding and copy a plain-language prompt for your AI tool.</p></article>
      </div>
    </section>

    <section class="checks-section wrap" id="what-we-check" aria-labelledby="checks-title">
      <div class="checks-header"><h2 id="checks-title">What we check.</h2><p>Focused on the mistakes that show up most often in fast, AI-assisted builds.</p></div>
      <div class="rules-list" id="rules-list"></div>
    </section>
  </main>

  <footer class="site-footer wrap"><a class="brand footer-brand" href="#top"><span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span><span class="brand-word">LaunchCheck</span></a><p>Common checks only. No tool can guarantee security.</p><span class="footer-year">2026</span></footer>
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
const repoUrlInput = document.querySelector('#repo-url')
const repoButton = document.querySelector('#repo-button')
const dependencyReport = document.querySelector('#dependency-report')
const scanDetails = document.querySelector('#scan-details')

let findings = []
let revealedFindingIds = new Set()
let scanFrame = null
let finishTimer = null
let focusedLine = null
let currentFiles = null
let reportFileCount = 1
let issueGroups = new Map()
let dependencyRequestId = 0
let lastCompletedScore = null
let lastScoreChange = null
const aiRequestTimes = []
const AI_CLIENT_LIMIT = 10
const AI_CLIENT_WINDOW = 60_000
const AI_SNIPPET_LENGTH = 300

function cancelScan() {
  if (scanFrame !== null) window.cancelAnimationFrame(scanFrame)
  if (finishTimer !== null) window.clearTimeout(finishTimer)
  scanFrame = null
  finishTimer = null
}

function updateFindingHighlights() {
  const visibleFile = fileName.textContent
  const flaggedLines = new Set(findings
    .filter((finding) => revealedFindingIds.has(finding.id) && finding.fileName === visibleFile)
    .map((finding) => finding.line))
  Array.from(lineHighlights.children).forEach((lineElement, index) => {
    lineElement.classList.toggle('line-flagged', flaggedLines.has(index + 1))
    lineElement.classList.toggle('line-focused', focusedLine === index + 1)
  })
}

function apiErrorMessage(data, response, fallback) {
  if (data && typeof data.error === 'string' && data.error) return data.error
  if (response.status === 404) {
    return 'This server check is not available. Deploy the site with Git or the Netlify CLI so the Netlify Functions go live. A zip upload does not deploy functions.'
  }
  return `${fallback} (${response.status}).`
}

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
    lineElement.append(createElement('span', 'line-code', line || ' '))
    lineHighlights.append(lineElement)
  })
  lineCount.textContent = `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`
  updateFindingHighlights()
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
  cancelScan()
  dependencyRequestId += 1
  findings = []
  revealedFindingIds = new Set()
  issueGroups = new Map()
  reportFileCount = 1
  lastScoreChange = null
  focusedLine = null
  hideExtras()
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

function appendFinding(finding) {
  if (revealedFindingIds.has(finding.id)) return false
  revealedFindingIds.add(finding.id)
  let container = issueList
  if (reportFileCount > 1) {
    let groupList = issueGroups.get(finding.fileName)
    if (!groupList) {
      const group = createElement('section', 'issue-group')
      const heading = createElement('h3', 'issue-group-title', finding.fileName)
      groupList = createElement('div', 'issue-group-list')
      group.append(heading, groupList)
      issueList.append(group)
      issueGroups.set(finding.fileName, groupList)
    }
    container = groupList
  }
  container.append(renderIssue(finding))
  return true
}

function revealUpTo(line) {
  let added = false
  findings.forEach((finding) => {
    if (finding.line <= line && appendFinding(finding)) added = true
  })
  if (added) reportFooter.hidden = false
}

function calculateScore(issues) {
  return scoreFindings(issues)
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
    const place = reportFileCount > 1 ? ` in ${reportFileCount} files` : ' before publishing'
    statusDescription.textContent = `${visibleFindings.length} ${visibleFindings.length === 1 ? 'common issue needs' : 'common issues need'} your attention${place}.`
  } else if (complete) {
    statusTitle.textContent = 'No common issues found'
    statusDescription.textContent = reportFileCount > 1
      ? `The files passed the checks in the LaunchCheck inspection list. Review every file before you publish.`
      : 'This code passed the patterns in the LaunchCheck inspection list. This is not a security guarantee.'
  }
  reportSummary.hidden = !complete && !visibleFindings.length
  reportSummary.replaceChildren()
  if (complete || visibleFindings.length) {
    reportSummary.append(createElement('span', 'summary-count', `${visibleFindings.length} ${visibleFindings.length === 1 ? 'finding' : 'findings'}`))
    if (complete && lastScoreChange) {
      reportSummary.append(createElement('span', 'summary-change', `rescan score ${lastScoreChange.before} → ${lastScoreChange.after}`))
    }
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
  issueButton.dataset.file = finding.fileName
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
  actions.append(promptButton)
  const explainButton = createElement('button', 'explain-button', 'Explain with AI')
  explainButton.type = 'button'
  explainButton.dataset.explainId = finding.id
  explainButton.setAttribute('aria-label', `Explain the line ${finding.line} finding with AI`)
  actions.append(explainButton)
  card.append(top, title, explanation, fix, actions)
  return card
}

function renderIssues() {
  const visible = findings.filter((finding) => revealedFindingIds.has(finding.id))
  revealedFindingIds = new Set()
  issueList.replaceChildren()
  issueGroups = new Map()
  visible.forEach((finding) => appendFinding(finding))
  reportFooter.hidden = !revealedFindingIds.size
}

function hideExtras() {
  if (dependencyReport) {
    dependencyReport.hidden = true
    dependencyReport.replaceChildren()
  }
  if (scanDetails) {
    scanDetails.hidden = true
    scanDetails.replaceChildren()
  }
}

function startScan() {
  cancelScan()
  const hasRepoFiles = Boolean(currentFiles && currentFiles.length)
  if (!hasRepoFiles && !codeInput.value.trim()) {
    setInputMessage('Add some code first. The code scan runs in this browser and sends nothing.', 'message-error')
    codeInput.focus()
    return
  }
  const filesForScan = hasRepoFiles ? currentFiles : [{ name: fileName.textContent, content: codeInput.value }]
  reportFileCount = filesForScan.length
  setInputMessage(reportFileCount > 1 ? `Scanning ${reportFileCount} files in your browser…` : 'Scanning each line in your browser…', 'message-active')
  findings = scanFiles(filesForScan).flatMap((result) => result.findings)
  revealedFindingIds = new Set()
  issueGroups = new Map()
  focusedLine = null
  renderStatus(false)
  issueList.replaceChildren()
  reportFooter.hidden = true
  updateFindingHighlights()
  editorShell.classList.add('is-scanning')
  scanButton.disabled = true
  scanLabel.textContent = 'Inspecting…'
  const multiFile = reportFileCount > 1
  const lineTotal = Math.max(1, getLines().length)
  const total = findings.length
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const scheduleFinish = (delay) => {
    finishTimer = window.setTimeout(() => {
      finishTimer = null
      finishScan()
    }, delay)
  }

  if (reduceMotion) {
    if (multiFile) findings.forEach((finding) => appendFinding(finding))
    else revealUpTo(lineTotal)
    if (revealedFindingIds.size) reportFooter.hidden = false
    editorShell.style.setProperty('--scan-progress', '100%')
    updateFindingHighlights()
    renderStatus(false)
    scheduleFinish(0)
  } else if (multiFile) {
    // Reveal findings in small batches so large repos stay smooth.
    const batchSize = total ? Math.max(1, Math.ceil(total / 20)) : 1
    let shown = 0
    if (!total) {
      editorShell.style.setProperty('--scan-progress', '100%')
      scheduleFinish(180)
    } else {
      const step = () => {
        scanFrame = null
        shown = Math.min(total, shown + batchSize)
        editorShell.style.setProperty('--scan-progress', `${(shown / total) * 100}%`)
        findings.slice(0, shown).forEach((finding) => appendFinding(finding))
        if (revealedFindingIds.size) reportFooter.hidden = false
        updateFindingHighlights()
        renderStatus(false)
        if (shown >= total) {
          scheduleFinish(180)
        } else {
          scanFrame = window.requestAnimationFrame(step)
        }
      }
      scanFrame = window.requestAnimationFrame(step)
    }
  } else {
    const batchSize = Math.max(1, Math.ceil(lineTotal / 30))
    let currentLine = 0
    const step = () => {
      scanFrame = null
      currentLine = Math.min(lineTotal, currentLine + batchSize)
      editorShell.style.setProperty('--scan-progress', `${(currentLine / lineTotal) * 100}%`)
      revealUpTo(currentLine)
      updateFindingHighlights()
      renderStatus(false)
      if (currentLine >= lineTotal) {
        scheduleFinish(180)
      } else {
        scanFrame = window.requestAnimationFrame(step)
      }
    }
    scanFrame = window.requestAnimationFrame(step)
  }

  runDependencyCheck(filesForScan)
}

function renderRepoDetails(repoData) {
  scanDetails.hidden = false
  scanDetails.replaceChildren()
  const repoName = repoData.repo ? `${repoData.repo.owner}/${repoData.repo.name}` : 'the repository'
  const branchText = repoData.repo && repoData.repo.branch ? ` (branch ${repoData.repo.branch})` : ''
  scanDetails.append(createElement('p', 'scan-detail-note', `Loaded ${repoData.files.length} files from ${repoName}${branchText}.`))
  if (repoData.truncated) {
    scanDetails.append(createElement('p', 'scan-detail-note dependency-warning', 'GitHub returned a partial file list because the repository is very large.'))
  }
  if (repoData.skipped && repoData.skipped.length) {
    const totalSkipped = repoData.skippedCount || repoData.skipped.length
    const details = createElement('details', 'skipped-details')
    details.append(createElement('summary', '', `Skipped ${totalSkipped} ${totalSkipped === 1 ? 'file' : 'files'}`))
    const list = createElement('ul', 'skipped-list')
    repoData.skipped.slice(0, 100).forEach((item) => {
      list.append(createElement('li', '', `${item.path} — ${item.reason}`))
    })
    if (totalSkipped > repoData.skipped.length) {
      list.append(createElement('li', '', `…and ${totalSkipped - repoData.skipped.length} more.`))
    }
    details.append(list)
    scanDetails.append(details)
  }
}

async function runDependencyCheck(files) {
  const requestId = ++dependencyRequestId
  const lockFile = (files || []).find((file) => /(^|\/)package-lock\.json$/.test(file.name))
  dependencyReport.hidden = false
  dependencyReport.replaceChildren()
  if (!lockFile) {
    dependencyReport.append(createElement('p', 'dependency-note', 'Dependency check skipped: no package-lock.json file was provided.'))
    return
  }
  const parsed = parseLockfile(lockFile.content)
  if (parsed.error) {
    dependencyReport.append(createElement('p', 'dependency-note dependency-warning', `Dependency check skipped: ${parsed.error}`))
    return
  }
  dependencyReport.append(createElement('p', 'dependency-note', `Checking ${parsed.packages.length} exact package versions against the OSV database…`))
  try {
    const response = await fetch('/api/osv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packages: parsed.packages }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(apiErrorMessage(data, response, 'The dependency check failed'))
    if (requestId !== dependencyRequestId) return
    renderDependencyReport(data.results || [])
  } catch (error) {
    if (requestId !== dependencyRequestId) return
    const message = error instanceof Error && error.message ? error.message : 'The OSV service could not be reached.'
    dependencyReport.replaceChildren(createElement('p', 'dependency-note dependency-warning', `Dependency check failed: ${message}`))
  }
}

function renderDependencyReport(results) {
  dependencyReport.replaceChildren()
  const checked = results.length
  const affected = results.filter((item) => item.issues && item.issues.length)
  const summary = createElement('p', 'dependency-note', `Dependency check: ${checked} ${checked === 1 ? 'package' : 'packages'} checked, ${affected.length} with known issues.`)
  dependencyReport.append(summary)
  if (!affected.length) {
    dependencyReport.append(createElement('p', 'dependency-note', 'OSV found no known vulnerabilities for these exact versions. New issues can be published at any time.'))
    return
  }
  const list = createElement('ul', 'dependency-list')
  affected.forEach((item) => {
    item.issues.forEach((issue) => {
      const entry = createElement('li', 'dependency-item')
      entry.append(createElement('strong', '', `${item.package}@${item.version}`), document.createTextNode(` — ${issue.summary} (${issue.id})`))
      entry.append(createElement('span', 'dependency-fixed', issue.fixed ? `Fixed in version ${issue.fixed}` : 'No fixed version listed by OSV'))
      list.append(entry)
    })
  })
  dependencyReport.append(list)
}

async function fetchRepo() {
  const url = repoUrlInput.value.trim()
  if (!url) {
    setInputMessage('Paste a public GitHub repository URL first.', 'message-error')
    repoUrlInput.focus()
    return
  }
  cancelScan()
  repoButton.disabled = true
  repoButton.textContent = 'Fetching…'
  setInputMessage('Fetching repository files from GitHub… This can take a moment.', 'message-active')
  try {
    const response = await fetch('/api/github', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(apiErrorMessage(data, response, 'The repository fetch failed'))
    if (!Array.isArray(data.files) || !data.files.length) {
      throw new Error('No scannable text files were found in that repository. Check the skipped files after a scan of another repo, or paste code instead.')
    }
    const files = data.files.map((file) => ({ name: file.path, content: file.content }))
    currentFiles = files
    lastCompletedScore = null
    lastScoreChange = null
    codeInput.value = files[0].content
    fileName.textContent = files[0].path
    resetReport('Repository files loaded. The scan runs automatically.')
    updateEditor()
    renderRepoDetails(data)
    startScan()
    setInputMessage(`Loaded ${files.length} ${files.length === 1 ? 'file' : 'files'} from GitHub. Scanning ${files.length === 1 ? 'the file' : 'the files'} in your browser…`, 'message-active')
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'Could not fetch that repository.'
    setInputMessage(message, 'message-error')
  } finally {
    repoButton.disabled = false
    repoButton.textContent = 'Fetch repo'
  }
}

function finishScan() {
  editorShell.classList.remove('is-scanning')
  scanButton.disabled = false
  scanLabel.textContent = 'Scan again'
  setInputMessage(findings.length ? 'Inspection complete. Review the marked lines below.' : 'Inspection complete. No matching patterns found.', findings.length ? 'message-warning' : 'message-success')
  const newScore = calculateScore(findings)
  lastScoreChange = lastCompletedScore !== null ? { before: lastCompletedScore, after: newScore } : null
  lastCompletedScore = newScore
  renderStatus(true)
  renderIssues()
  updateFindingHighlights()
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
  button.textContent = 'Copied'
  window.setTimeout(() => { button.textContent = 'Copy fix prompt' }, 1800)
}

function showFile(file) {
  if (!file) return
  currentFiles = null
  lastCompletedScore = null
  if (file.size > 250000) {
    setInputMessage('That file is over 250 KB. Paste a smaller section to keep the scan quick.', 'message-error')
    return
  }
  const reader = new FileReader()
  reader.addEventListener('load', () => {
    codeInput.value = String(reader.result || '')
    fileName.textContent = file.name
    resetReport('File loaded in this browser. Run a scan when you are ready.')
    updateEditor()
    setInputMessage('File loaded in this browser. Its content is not uploaded.', 'message-success')
  })
  reader.addEventListener('error', () => setInputMessage('That file could not be read. Try pasting the code instead.', 'message-error'))
  reader.readAsText(file)
}

const DEPENDENCY_CHECK = {
  id: 'dependencies',
  shortLabel: 'Dependencies',
  title: 'Known vulnerable dependencies',
  description: 'Exact versions from package-lock.json are checked against the OSV database. This check runs only when a package-lock.json file is present.',
  severity: 'warning',
  severityLabel: 'Review needed',
  fix: 'Update the package to the fixed version shown in the report, or remove it if you no longer need it.',
}

function renderRules() {
  ;[...RULES, DEPENDENCY_CHECK].forEach((rule, index) => {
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
  cancelScan()
  currentFiles = null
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
  cancelScan()
  currentFiles = null
  lastCompletedScore = null
  scanButton.disabled = false
  scanLabel.textContent = 'Scan code'
  codeInput.value = ''
  fileName.textContent = 'untitled.js'
  resetReport()
  setInputMessage('Editor cleared. Your code was only held in this page.', 'message-active')
  codeInput.focus()
})
sampleButton.addEventListener('click', () => {
  currentFiles = null
  lastCompletedScore = null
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
  if (issueButton) {
    const file = issueButton.dataset.file
    if (file && currentFiles && file !== fileName.textContent) {
      const target = currentFiles.find((item) => item.name === file)
      if (target) {
        codeInput.value = target.content
        fileName.textContent = target.name
        updateEditor()
      }
    }
    jumpToLine(Number(issueButton.dataset.line))
    updateFindingHighlights()
  }
  const promptButton = event.target.closest('.prompt-button')
  if (promptButton) {
    const finding = findings.find((item) => item.id === promptButton.dataset.promptId)
    if (finding) copyPrompt(promptButton, finding)
  }
  const explainButton = event.target.closest('.explain-button')
  if (explainButton) {
    const finding = findings.find((item) => item.id === explainButton.dataset.explainId)
    if (finding) explainWithAi(explainButton, finding)
  }
})

function canAskAi() {
  const now = Date.now()
  while (aiRequestTimes.length && now - aiRequestTimes[0] > AI_CLIENT_WINDOW) aiRequestTimes.shift()
  return aiRequestTimes.length < AI_CLIENT_LIMIT
}

async function explainWithAi(button, finding) {
  const card = button.closest('.issue-card')
  if (!card || button.disabled) return
  let output = card.querySelector('.issue-ai')
  if (!output) {
    output = createElement('p', 'issue-ai')
    output.setAttribute('role', 'status')
    output.hidden = true
    card.append(output)
  }
  if (!canAskAi()) {
    output.className = 'issue-ai is-error'
    output.hidden = false
    output.textContent = 'AI explanations are paused for a moment. The built-in explanation above still applies. Try again in a minute.'
    return
  }
  aiRequestTimes.push(Date.now())
  // Send only a short, masked snippet. The server masks it again before use.
  const snippet = maskSecrets(finding.source || '').slice(0, AI_SNIPPET_LENGTH)
  const originalLabel = button.textContent
  button.disabled = true
  button.textContent = 'Asking AI…'
  output.hidden = true
  output.textContent = ''
  try {
    const response = await fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ruleId: finding.ruleId, snippet }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(apiErrorMessage(data, response, 'The AI request failed'))
    const explanation = typeof data.explanation === 'string' ? data.explanation.trim() : ''
    if (!explanation) throw new Error('The AI service returned an empty answer.')
    output.className = 'issue-ai'
    output.hidden = false
    output.textContent = `AI explanation: ${explanation}`
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'The AI service could not be reached.'
    output.className = 'issue-ai is-error'
    output.hidden = false
    output.textContent = `${message} The built-in explanation above still applies.`
  } finally {
    button.disabled = false
    button.textContent = originalLabel
  }
}

const dropZone = document.querySelector('.drop-zone')
dropZone.addEventListener('dragover', (event) => {
  event.preventDefault()
  dropZone.classList.add('is-dragging')
})
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('is-dragging'))
dropZone.addEventListener('drop', (event) => {
  event.preventDefault()
  event.stopPropagation()
  dropZone.classList.remove('is-dragging')
  showFile(event.dataTransfer.files[0])
})
dropZone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    fileInput.click()
  }
})
repoButton.addEventListener('click', fetchRepo)
repoUrlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    fetchRepo()
  }
})

renderRules()
codeInput.value = SAMPLE_CODE
fileName.textContent = 'sample-dashboard.js'
resetReport('Sample code is ready. Run the scan to see how the report works.')
setInputMessage('Sample loaded. The values are fake and stay in this browser.', 'message-active')
updateEditor()
