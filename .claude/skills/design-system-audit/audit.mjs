// Liest die <style>-Blöcke aller .vue-Dateien und meldet Kandidaten fürs Design-System.
// Aufruf: node .claude/skills/design-system-audit/audit.mjs [modus] [regex]
// Modi: report (Standard: alles unten), global, classes, bodies, grep <regex>
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = 'src/renderer/src'
const [mode = 'report', pattern] = process.argv.slice(2)

const files = []
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (entry.name.endsWith('.vue')) files.push(path)
  }
}
walk(root)

const rules = []
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const block of text.matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)) {
    const scoped = /scoped/.test(block[1])
    const css = block[2].replace(/\/\*[\s\S]*?\*\//g, '')
    for (const rule of css.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)) {
      rules.push({
        file: relative(root, file).replaceAll('\\', '/'),
        scoped,
        selector: rule[1].trim().replace(/\s+/g, ' '),
        body: rule[2].trim().replace(/\s+/g, ' ')
      })
    }
  }
}

const short = (file) => file.split('/').pop()

function global() {
  const hits = rules.filter((rule) => !rule.scoped)
  console.log(`\n## Ungescopte Regeln in .vue (${hits.length})`)
  for (const rule of hits) console.log(`${rule.file} :: ${rule.selector}`)
}

function classes() {
  const byClass = new Map()
  for (const rule of rules) {
    for (const name of new Set(rule.selector.match(/\.[a-zA-Z][\w-]*/g) ?? [])) {
      if (!byClass.has(name)) byClass.set(name, new Set())
      byClass.get(name).add(rule.file)
    }
  }
  const hits = [...byClass].filter(([, set]) => set.size >= 3).sort((a, b) => b[1].size - a[1].size)
  console.log(`\n## Klassen mit Regeln in 3+ Dateien (${hits.length}; oft nur gleiche Namen, prüfen)`)
  for (const [name, set] of hits) console.log(set.size, name, [...set].map(short).join(' '))
}

function bodies() {
  const byBody = new Map()
  for (const rule of rules) {
    const key = rule.body
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .sort()
      .join('; ')
    if (key.split(';').length < 3) continue
    if (!byBody.has(key)) byBody.set(key, [])
    byBody.get(key).push(`${short(rule.file)}: ${rule.selector}`)
  }
  const hits = [...byBody]
    .filter(([, list]) => new Set(list.map((line) => line.split(':')[0])).size >= 2)
    .sort((a, b) => b[1].length - a[1].length)
  console.log(`\n## Gleiche Deklarationsblöcke in 2+ Dateien (${hits.length})`)
  for (const [key, list] of hits) console.log(`\n[${list.length}] ${key}\n   ${list.join('\n   ')}`)
}

function grep(source) {
  const re = new RegExp(source)
  for (const rule of rules) {
    if (re.test(`${rule.selector} {${rule.body}}`)) {
      console.log(`${rule.file}${rule.scoped ? '' : ' [GLOBAL]'} :: ${rule.selector} { ${rule.body} }`)
    }
  }
}

if (mode === 'report') {
  global()
  bodies()
  classes()
} else if (mode === 'global') global()
else if (mode === 'classes') classes()
else if (mode === 'bodies') bodies()
else if (mode === 'grep' && pattern) grep(pattern)
else console.error('Modi: report, global, classes, bodies, grep <regex>')
