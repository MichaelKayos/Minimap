import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import * as v from 'valibot'

const slug = v.pipe(v.string(), v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), v.maxLength(70))
export const line = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200), v.regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u))
const named = { title: line, description: v.pipe(line, v.maxLength(160)) }
const ticket = v.strictObject({
  file: v.pipe(v.string(), v.regex(/^\d{2,}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/)),
  create: v.optional(
    v.strictObject({
      ...named,
      type: v.picklist(['grilling', 'research', 'prototype', 'task']),
      criteria: v.pipe(v.array(line), v.minLength(1))
    })
  )
})
const plan = v.strictObject({
  epic: v.optional(slug),
  newEpic: v.optional(v.strictObject({ id: slug, ...named })),
  feature: slug,
  newFeature: v.optional(v.strictObject(named)),
  tickets: v.optional(v.array(ticket), [])
})

// Nur Pfade unter dem ausgewählten Worktree, auch bei lokalen Verweisen.
export function inside(root, file) {
  let path = root
  for (const part of file.split('/')) {
    if (!part || part === '..' || /[\\:]/.test(part)) throw Error('Ungültiger Pfad')
    path = join(path, part)
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error('Verweis: ' + file)
  }
  return path
}

export function read(path) {
  return readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
}

function ticketText({ file, create }) {
  const { title, description, type, criteria } = create
  return [
    '# ' + file.split('-')[0] + ': ' + title,
    '**What to build:** ' + description,
    '**Type:** ' + type,
    '**Status:** needs-triage',
    '## Abnahmekriterien',
    criteria.map((text) => '- [ ] ' + text).join('\n'),
    '## Comments\n'
  ].join('\n\n')
}

function proposal(path, content, edits) {
  if (!existsSync(path)) edits.push(() => writeFileSync(path, content, { flag: 'wx' }))
  else if (read(path) !== content) throw Error('Bereits belegt: ' + path)
}

export function board(root, input) {
  if (!input) return { refs: [], edits: [] }
  const p = v.parse(plan, input)
  const edits = []
  const config = inside(root, '.minimap/workflow.json')
  const original = read(config)
  const workflow = v.parse(
    v.looseObject({
      epics: v.optional(v.array(v.looseObject({ id: v.string(), title: v.string() })), [])
    }),
    JSON.parse(original)
  )
  const area = '.scratch/' + p.feature
  const spec = inside(root, area + '/spec.md')
  const current = existsSync(spec) ? read(spec) : ''
  const header = current.match(/^---\n([\s\S]*?)\n---\n/)?.[1]
  const assigned = header && v.parse(v.object({ epic: v.optional(slug) }), parse(header)).epic
  if (p.epic && p.newEpic) throw Error('Epic doppelt angegeben')
  const epic = p.newEpic?.id ?? p.epic ?? assigned
  if (assigned && assigned !== epic) throw Error('Feature gehört bereits zu ' + assigned)
  const found = workflow.epics.find((e) => e.id === epic)
  if (p.newEpic && !found) {
    workflow.epics.push(p.newEpic)
    edits.push(() => {
      if (read(config) !== original) throw Error('Workflow inzwischen geändert')
      writeFileSync(config, JSON.stringify(workflow, null, 2) + '\n')
    })
  } else if (p.newEpic && found.title !== p.newEpic.title) throw Error('Epic-ID belegt')
  else if (epic && !found) throw Error('Unbekanntes Epic')
  if (p.newFeature) {
    if (!current && existsSync(inside(root, area)) && readdirSync(inside(root, area)).length)
      throw Error('Bereich ohne Spezifikation bereits belegt')
    const { title, description } = p.newFeature
    const front = ['---', 'title: ' + JSON.stringify(title), 'description: ' + JSON.stringify(description)]
    if (epic) front.push('epic: ' + JSON.stringify(epic))
    edits.push(() => mkdirSync(inside(root, area), { recursive: true }))
    proposal(spec, [...front, '---', '', '# ' + title, ''].join('\n'), edits)
  } else {
    if (!header || /^(?:\*\*)?Status:(?:\*\*)? sunset/m.test(current)) throw Error('Aktives Feature fehlt')
    if (epic && !assigned)
      edits.push(() => {
        if (read(spec) !== current) throw Error('Feature inzwischen geändert')
        writeFileSync(spec, '---\nepic: ' + JSON.stringify(epic) + '\n' + current.slice(4))
      })
  }
  const refs = [{ kind: 'feature', ref: area }]
  if (epic) refs.push({ kind: 'file', ref: '.minimap/workflow.json' })
  const folder = inside(root, area + '/issues')
  const numbers = new Set()
  for (const t of p.tickets) {
    const ref = area + '/issues/' + t.file
    const path = inside(root, ref)
    const n = Number(t.file.split('-')[0])
    if (!n || numbers.has(n)) throw Error('Ungültige Ticketnummer')
    numbers.add(n)
    if (t.create) {
      if (existsSync(folder) && readdirSync(folder).some((f) => f !== t.file && Number(f.split('-')[0]) === n))
        throw Error('Ticketnummer belegt: ' + n)
      edits.push(() => mkdirSync(folder, { recursive: true }))
      proposal(path, ticketText(t), edits)
    } else if (!existsSync(path) || /^\*\*Status:\*\* (archived|resolved|wontfix)\b/m.test(read(path)))
      throw Error('Offenes Ticket fehlt: ' + ref)
    refs.push({ kind: 'ticket', ref })
  }
  return { refs, edits, epic, feature: area }
}
