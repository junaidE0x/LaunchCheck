import { parse } from 'acorn'
import { RULES, getRule, maskSecrets } from './rules.js'

const JS_EXTENSIONS = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx'])

function isJsLike(fileName) {
  const name = String(fileName || '').toLowerCase()
  const dot = name.lastIndexOf('.')
  if (dot === -1) return true
  return JS_EXTENSIONS.has(name.slice(dot + 1))
}

// ---------- Acorn-based innerHTML flow check ----------

const SAFE_GLOBALS = new Set([
  'window', 'document', 'console', 'JSON', 'Math', 'Object', 'Array', 'String', 'Number',
  'Boolean', 'Date', 'Promise', 'RegExp', 'localStorage', 'sessionStorage', 'navigator',
  'undefined', 'NaN', 'Infinity',
])

const UNTRUSTED_PATHS = [
  /(?:^|\.)location(?:\.|$)/,
  /^document\.(?:cookie|referrer|URL)$/,
  /(?:^|\.)(?:req|request|ctx|event|evt|e)\.(?:query|body|params|headers|url|target|currentTarget)(?:\.|$)/,
  /(?:^|\.)(?:localStorage|sessionStorage)\.getItem$/,
]

function memberPath(node) {
  if (!node) return null
  if (node.type === 'Identifier') return node.name
  if (node.type === 'ThisExpression') return 'this'
  if (node.type === 'ChainExpression') return memberPath(node.expression)
  if (node.type === 'MemberExpression') {
    const objectPath = memberPath(node.object)
    if (!objectPath) return null
    let prop = null
    if (!node.computed && node.property.type === 'Identifier') prop = node.property.name
    else if (node.computed && node.property.type === 'Literal') prop = String(node.property.value)
    return prop === null ? null : `${objectPath}.${prop}`
  }
  return null
}

function isUntrustedPath(path) {
  return path !== null && UNTRUSTED_PATHS.some((pattern) => pattern.test(path))
}

function isTainted(node, env) {
  if (!node) return false
  switch (node.type) {
    case 'Literal':
      return false
    case 'Identifier':
      if (env.has(node.name)) return env.get(node.name)
      return !SAFE_GLOBALS.has(node.name)
    case 'TemplateLiteral':
      return node.expressions.some((expression) => isTainted(expression, env))
    case 'TaggedTemplateExpression':
      return true
    case 'BinaryExpression':
    case 'LogicalExpression':
      return isTainted(node.left, env) || isTainted(node.right, env)
    case 'ConditionalExpression':
      return isTainted(node.consequent, env) || isTainted(node.alternate, env)
    case 'UnaryExpression':
      if (node.operator === 'typeof' || node.operator === 'void') return false
      return isTainted(node.argument, env)
    case 'UpdateExpression':
      return true
    case 'AwaitExpression':
      return isTainted(node.argument, env)
    case 'ChainExpression':
      return isTainted(node.expression, env)
    case 'SequenceExpression':
      return isTainted(node.expressions[node.expressions.length - 1], env)
    case 'SpreadElement':
      return isTainted(node.argument, env)
    case 'MemberExpression': {
      const path = memberPath(node)
      if (isUntrustedPath(path)) return true
      if (!node.computed && node.property.type === 'Identifier' && (node.property.name === 'value' || node.property.name === 'files')) {
        return true
      }
      return isTainted(node.object, env)
    }
    case 'CallExpression':
    case 'NewExpression': {
      const callee = node.callee
      const path = memberPath(callee)
      const name = callee.type === 'Identifier'
        ? callee.name
        : callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier'
          ? callee.property.name
          : null
      if (name === 'prompt' || name === 'URLSearchParams' || name === 'fetch') return true
      if (isUntrustedPath(path)) return true
      if (callee.type === 'MemberExpression' && isTainted(callee.object, env)) return true
      return node.arguments.some((argument) => argument.type !== 'SpreadElement' && isTainted(argument, env))
    }
    case 'ArrayExpression':
      return node.elements.some((element) => element && element.type !== 'SpreadElement' && isTainted(element, env))
    case 'ObjectExpression':
      return node.properties.some((property) => property.type === 'SpreadElement'
        ? isTainted(property.argument, env)
        : isTainted(property.value, env))
    case 'AssignmentExpression':
      return isTainted(node.right, env)
    default:
      return true
  }
}

function collectPatternNames(pattern, out = []) {
  if (!pattern) return out
  switch (pattern.type) {
    case 'Identifier':
      out.push(pattern.name)
      break
    case 'ObjectPattern':
      pattern.properties.forEach((property) => {
        collectPatternNames(property.type === 'RestElement' ? property.argument : property.value, out)
      })
      break
    case 'ArrayPattern':
      pattern.elements.forEach((element) => collectPatternNames(element, out))
      break
    case 'RestElement':
      collectPatternNames(pattern.argument, out)
      break
    case 'AssignmentPattern':
      collectPatternNames(pattern.left, out)
      break
    default:
      break
  }
  return out
}

function isInnerHtmlTarget(node) {
  if (!node || node.type !== 'MemberExpression') return false
  if (!node.computed && node.property.type === 'Identifier') return node.property.name === 'innerHTML'
  if (node.computed && node.property.type === 'Literal') return node.property.value === 'innerHTML'
  return false
}

function walkChildren(node, env, onInnerHtml) {
  Object.keys(node).forEach((key) => {
    if (key === 'type' || key === 'start' || key === 'end' || key === 'loc') return
    const value = node[key]
    if (Array.isArray(value)) value.forEach((item) => walkAst(item, env, onInnerHtml))
    else if (value && typeof value === 'object' && typeof value.type === 'string') walkAst(value, env, onInnerHtml)
  })
}

function walkAst(node, env, onInnerHtml) {
  if (!node || typeof node.type !== 'string') return
  switch (node.type) {
    case 'VariableDeclarator': {
      if (node.init) walkAst(node.init, env, onInnerHtml)
      const taint = node.init ? isTainted(node.init, env) : true
      if (node.id.type === 'Identifier') env.set(node.id.name, taint)
      else collectPatternNames(node.id).forEach((name) => env.set(name, true))
      return
    }
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression': {
      if (node.id) env.set(node.id.name, false)
      const child = new Map(env)
      node.params.forEach((param) => {
        collectPatternNames(param).forEach((name) => child.set(name, true))
      })
      if (node.body.type === 'BlockStatement') node.body.body.forEach((statement) => walkAst(statement, child, onInnerHtml))
      else walkAst(node.body, child, onInnerHtml)
      return
    }
    case 'AssignmentExpression': {
      if (isInnerHtmlTarget(node.left)) {
        if (node.operator !== '=' || isTainted(node.right, env)) onInnerHtml(node)
      }
      walkAst(node.right, env, onInnerHtml)
      if (node.left.type === 'Identifier') {
        env.set(node.left.name, node.operator === '=' ? isTainted(node.right, env) : true)
      } else if (node.left.type === 'MemberExpression') {
        walkAst(node.left.object, env, onInnerHtml)
        if (node.left.computed) walkAst(node.left.property, env, onInnerHtml)
      } else {
        walkAst(node.left, env, onInnerHtml)
      }
      return
    }
    case 'BlockStatement': {
      const child = new Map(env)
      node.body.forEach((statement) => walkAst(statement, child, onInnerHtml))
      return
    }
    case 'ForStatement':
    case 'ForInStatement':
    case 'ForOfStatement': {
      const child = new Map(env)
      walkChildren(node, child, onInnerHtml)
      return
    }
    default:
      walkChildren(node, env, onInnerHtml)
  }
}

function parseJs(source) {
  const base = { ecmaVersion: 'latest', locations: true, allowHashBang: true, allowReturnOutsideFunction: true }
  for (const sourceType of ['module', 'script']) {
    try {
      return parse(source, { ...base, sourceType })
    } catch {
      // Try the next source type, then fall back to pattern rules.
    }
  }
  return null
}

// Returns line numbers, or null when Acorn could not parse the source.
export function findInnerHtmlLines(source) {
  const ast = parseJs(source)
  if (!ast) return null
  const lines = []
  walkAst(ast, new Map(), (node) => lines.push(node.loc.start.line))
  return lines
}

// ---------- Public scanning API ----------

export function scanText(source, options = {}) {
  const text = String(source ?? '')
  const fileName = options.fileName || 'untitled.js'
  const lines = text.split('\n')
  const acornLines = options.useAst === false || !isJsLike(fileName) ? null : findInnerHtmlLines(text)
  const findings = []
  const seen = new Set()

  const add = (ruleId, line) => {
    const key = `${ruleId}:${line}`
    if (seen.has(key)) return
    seen.add(key)
    findings.push({
      id: `${fileName}:${ruleId}:${line}`,
      ruleId,
      line,
      source: maskSecrets(lines[line - 1] ?? ''),
      fileName,
    })
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1
    RULES.forEach((rule) => {
      // When Acorn parsed the file, innerHTML is checked by the flow analysis below.
      if (rule.id === 'inner-html' && acornLines !== null) return
      if (rule.test(line)) add(rule.id, lineNumber)
    })
  })

  if (acornLines !== null) acornLines.forEach((line) => add('inner-html', line))

  const order = new Map(RULES.map((rule, index) => [rule.id, index]))
  findings.sort((a, b) => a.line - b.line || order.get(a.ruleId) - order.get(b.ruleId))
  return findings
}

// Scan many files at once. Returns one entry per file.
export function scanFiles(files) {
  return (files || []).map((file) => {
    const fileName = file?.name || file?.fileName || 'untitled.js'
    return { fileName, findings: scanText(file?.content ?? '', { fileName }) }
  })
}

export function scoreFindings(findings) {
  const weights = { danger: 20, warning: 10 }
  const total = (findings || []).reduce((score, finding) => {
    const rule = getRule(finding.ruleId)
    return score + (rule ? weights[rule.severity] || 0 : 0)
  }, 0)
  return Math.max(0, 100 - total)
}
