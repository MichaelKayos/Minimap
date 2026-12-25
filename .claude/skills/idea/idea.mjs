import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as v from 'valibot'
import { emptyDescription, newMeta, parseRecordFile, renderRecord } from '../../../scripts/lib/pr-record.mjs'
import { parseWorktrees, worktreeFolder } from '../../../scripts/lib/worktree-plan.mjs'
import { board, inside, line, read } from './board.mjs'
import { value, withContexts } from './context.mjs'

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim()
const trees = () => parseWorktrees(git('.', '-c', 'core.quotePath=false', 'worktree', 'list', '--porcelain'))
const records = '.minimap/pull-requests'
const template = fileURLToPath(new URL('../../../PULL_REQUEST_TEMPLATE.md', import.meta.url))
const slug = v.pipe(v.string(), v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), v.maxLength(70))

function studioIdeas(root) {
  const folder = '.minimap/studio/ideas'
  const dir = inside(root, folder)
  if (!existsSync(dir)) return []
  const versions = new Map()
  for (const id of readdirSync(dir).filter((id) => v.is(v.pipe(v.string(), v.uuid()), id))) {
    const meta = inside(root, folder + '/' + id + '/version.json')
    const source = folder + '/' + id + '/index.html'
    if (!existsSync(meta) || !existsSync(inside(root, source))) continue
    const result = v.safeParse(
      v.pipe(
        v.string(),
        v.parseJson(),
        v.object({
          version: v.object({ id: v.literal(id), path: v.literal(source), idea: v.string(), createdAt: v.string() })
        })
      ),
      read(meta)
    )
    if (!result.success) continue
    const { idea, createdAt } = result.output.version
    if (!versions.has(idea) || versions.get(idea).createdAt < createdAt)
      versions.set(idea, { title: idea, createdAt, source, worktree: root })
  }
  return [...versions.values()]
}

// Datensätze liegen auch in anderen Branches. Die Arbeitskopie des PRs ist maßgeblich.
function list() {
  const all = trees()
  const ideas = new Map()
  for (const tree of all.filter((t) => t.main || t.branch?.startsWith('idea/') || resolve(t.path) === process.cwd())) {
    if (tree.prunable || !existsSync(tree.path)) continue
    const dir = inside(tree.path, records)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).filter((n) => /^pr-[\w-]+\.md$/.test(n))) {
      const file = records + '/' + name
      const pr = parseRecordFile(read(inside(tree.path, file)))
      const m = pr?.meta
      if (!m || name !== m.id + '.md' || m.local_merged_at || !['ideation', 'design'].includes(m.stage)) continue
      const active = all.find((t) => t.branch === m.branch)
      if (active && active.path !== tree.path && active.branch.startsWith('idea/')) continue
      if (m.github && m.github.state?.toLowerCase() !== 'open') continue
      ideas.set(m.id, {
        id: m.id,
        title: m.title,
        stage: m.stage,
        branch: m.branch,
        context: m.arbeitsstand,
        worktree: active?.path,
        pr: file,
        url: m.github?.url,
        question: pr.description.match(/^## Offen\s*\n([^#\n]+)/m)?.[1]?.trim()
      })
    }
  }
  return [...ideas.values(), ...studioIdeas(git('.', 'rev-parse', '--show-toplevel'))]
}

function append(text, heading, lines) {
  const fresh = lines.filter((l) => !text.split('\n').includes(l))
  if (!fresh.length) return text
  const label = '## ' + heading
  const body = fresh.join('\n')
  // Ein eingeklappter Abschnitt nimmt die Zeilen innen auf, unter seiner Zusammenfassung.
  const re = new RegExp('^' + label + '[ \\t]*$(?:\\n\\n<details>\\n<summary>.*</summary>$)?', 'm')
  if (re.test(text)) return text.replace(re, (head) => head.trimEnd() + '\n\n' + body)
  const pos = text.search(/^## (Kommentare|Übergaben)|^<!-- minimap-pr:/m)
  if (pos < 0) return text.trimEnd() + '\n\n' + label + '\n\n' + body + '\n'
  return text.slice(0, pos) + label + '\n\n' + body + '\n\n' + text.slice(pos)
}

function writeChanged(path, original, next) {
  if (next === original) return
  if (original === undefined) writeFileSync(path, next, { flag: 'wx' })
  else {
    if (read(path) !== original) throw Error('Inzwischen geändert: ' + path)
    writeFileSync(path, next)
  }
}

async function setup(contexts, root, state, input) {
  const { branch, title, operation, assignee } = state
  const plan = board(root, input)
  const user = contexts.as({ kind: 'user' })
  const meta = newMeta({ title, branch, seed: operation, assignee, now: state.created, worktree: state.folder })
  const pr = records + '/' + meta.id + '.md'
  const idea = '.minimap/ideas/' + meta.id + '.md'
  const path = inside(root, pr)
  const note = inside(root, idea)
  const prior = existsSync(path) ? read(path) : undefined
  const parsed = prior && parseRecordFile(prior)
  if (
    prior !== undefined &&
    (parsed?.meta?.id !== meta.id ||
      parsed.meta.branch !== branch ||
      parsed.meta.local_merged_at ||
      (parsed.meta.github && parsed.meta.github.state?.toLowerCase() !== 'open'))
  )
    throw Error('PR-Zuordnung prüfen')
  const ctx = parsed
    ? await value(user.read(root, parsed.meta.arbeitsstand))
    : await value(
        user.create(root, {
          operationId: operation,
          title,
          entries: [{ id: operation, section: 'notes', text: title }],
          provenance: { origin: 'agent', author: '/idea' }
        })
      )
  if (ctx.state && ctx.state !== 'active') throw Error('Arbeitsstand inaktiv')
  meta.arbeitsstand = ctx.id
  await value(contexts.assign(root, ctx.id, root))
  for (const edit of plan.edits) edit()
  mkdirSync(inside(root, '.minimap/ideas'), { recursive: true })
  mkdirSync(inside(root, records), { recursive: true })
  const oldNote = existsSync(note) ? read(note) : undefined
  const refs = [plan.epic && '- Epic `' + plan.epic + '`', plan.feature && '- Feature `' + plan.feature + '`'].filter(
    Boolean
  )
  const tickets = plan.refs.filter((l) => l.kind === 'ticket').map((l) => '- `' + l.ref + '`')
  const initial = '# ' + title + '\n\n[Pull Request](../pull-requests/' + meta.id + '.md)\n\n## Bezüge\n'
  writeChanged(note, oldNote, append(oldNote ?? initial, 'Bezüge', [...refs, ...tickets]))
  const description = emptyDescription(read(template)).replace('**Was:**', () => '**Was:** ' + title)
  const text = prior ?? renderRecord(meta, description, '')
  const linked = append(text, 'Änderungen', ['- Idee `' + idea + '`', ...refs])
  writeChanged(path, prior, append(linked, 'Tickets', tickets))
  const links = await value(contexts.links(root, ctx.id))
  for (const link of [
    { kind: 'branch', ref: branch },
    { kind: 'file', ref: idea },
    { kind: 'file', ref: pr },
    ...plan.refs
  ]) {
    const known = links.find((l) => l.kind === link.kind && l.ref === link.ref)
    if (!known) await value(contexts.link(root, ctx.id, link))
    else if (known.status === 'changed' && [idea, pr].includes(link.ref))
      await value(contexts.confirmLink(root, ctx.id, known.id))
  }
  return {
    id: meta.id,
    context: ctx.id,
    branch,
    worktree: root,
    pr,
    idea,
    epic: plan.epic,
    links: await value(contexts.links(root, ctx.id))
  }
}

async function start(contexts, options) {
  const branch = 'idea/' + v.parse(slug, options.id)
  const all = trees()
  const main = all[0].path
  const root = join(main, '.claude', 'worktrees', worktreeFolder(branch))
  const existing = all.find((t) => t.branch === branch)
  const input = options.plan ? JSON.parse(read(resolve(options.plan))) : undefined
  if (!existing) {
    const title = v.parse(line, options.title)
    if (list().some((i) => i.pr && (i.title === title || i.branch === branch))) throw Error('Idee bereits vorhanden')
    if (!existsSync(join(main, 'node_modules'))) throw Error('Zuerst npm install im Hauptcheckout ausführen')
    git(main, 'fetch', 'origin', 'refs/heads/main:refs/remotes/origin/main')
    const base = git(main, 'rev-parse', 'origin/main')
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL('../../../scripts/dev/worktree.mjs', import.meta.url)), 'add', branch, '--from', base],
      { cwd: main, windowsHide: true }
    )
    if (git(root, 'rev-parse', 'HEAD') !== base) throw Error('Falsche Basis')
    const state = {
      title,
      branch,
      operation: randomUUID(),
      created: new Date().toISOString(),
      folder: relative(main, root).replaceAll('\\', '/'),
      assignee: options.assignee,
      base
    }
    writeFileSync(join(git(root, 'rev-parse', '--absolute-git-dir'), 'idea.json'), JSON.stringify(state), {
      flag: 'wx'
    })
  }
  if (existing && (resolve(existing.path) !== resolve(root) || existing.locked || existing.prunable))
    throw Error('Worktree prüfen')
  const dir = git(root, 'rev-parse', '--absolute-git-dir')
  const state = v.parse(
    v.object({
      title: line,
      branch: v.string(),
      operation: v.pipe(v.string(), v.uuid()),
      created: v.string(),
      folder: v.string(),
      assignee: v.optional(line),
      base: v.string()
    }),
    JSON.parse(read(join(dir, 'idea.json')))
  )
  if (
    state.branch !== branch ||
    (options.title && options.title !== state.title) ||
    git(root, 'branch', '--show-current') !== branch
  )
    throw Error('Idee oder Branch stimmt nicht überein')
  const lock = join(dir, 'idea.lock')
  writeFileSync(lock, String(process.pid), { flag: 'wx' })
  try {
    const result = await setup(contexts, root, state, input)
    if (git(root, 'rev-parse', 'HEAD') === state.base) {
      git(root, 'add', '--', result.idea, result.pr)
      git(root, 'commit', '--only', '-m', 'Idee anlegen: ' + state.title, '--', result.idea, result.pr)
    }
    return result
  } finally {
    unlinkSync(lock)
  }
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(['id', 'title', 'assignee', 'plan'].map((key) => [key, { type: 'string' }]))
  })
  if (positionals.length !== 1 || !['list', 'start'].includes(positionals[0]))
    throw Error('list | start --id <slug> [--title <Titel>] [--plan <Datei>]')
  const output = positionals[0] === 'list' ? list() : await withContexts((c) => start(c, values))
  console.log(JSON.stringify(output, null, 2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
