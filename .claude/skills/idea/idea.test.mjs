import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseRecordFile } from '../../../scripts/lib/pr-record.mjs'
import { board } from './board.mjs'

const cli = fileURLToPath(new URL('./idea.mjs', import.meta.url))
const title = 'Schneller suchen'
const plan = {
  newEpic: { id: 'navigation', title: 'Navigation', description: 'Wege zur Datei' },
  feature: 'suche',
  newFeature: { title, description: 'Dateien früher finden' },
  tickets: [
    {
      file: '01-ablauf.md',
      create: { type: 'grilling', title: 'Ablauf', description: 'Suche klären', criteria: ['Ziel ist klar'] }
    }
  ]
}

test('Aktuelles main, privater Arbeitsstand, unveröffentlichter PR und nachträgliche Zuordnung', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'minimap-idee-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const main = join(dir, 'projekt')
  const profile = join(dir, 'profil')
  mkdirSync(profile)
  mkdirSync(join(main, '.minimap'), { recursive: true })
  mkdirSync(join(main, 'node_modules'))
  const run = (cmd, ...args) =>
    execFileSync(cmd, args, {
      cwd: main,
      encoding: 'utf8',
      windowsHide: true,
      env: {
        ...process.env,
        MINIMAP_IDEA_PROFILE: profile,
        GIT_AUTHOR_NAME: 'Test',
        GIT_COMMITTER_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.invalid',
        GIT_COMMITTER_EMAIL: 'test@example.invalid'
      }
    }).trim()
  const git = (...args) => run('git', ...args)
  const call = (...args) => JSON.parse(run(process.execPath, cli, ...args))
  git('init', '-q', '-b', 'main')
  writeFileSync(join(main, '.minimap/workflow.json'), '{"epics":[]}')
  git('add', '.minimap')
  git('commit', '-qm', 'Start')
  git('clone', '-q', '--bare', main, join(dir, 'remote'))
  git('remote', 'add', 'origin', join(dir, 'remote'))
  git('commit', '--allow-empty', '-qm', 'Nur lokal')
  assert.deepEqual(call('list'), [])
  const version = crypto.randomUUID()
  const folder = '.minimap/studio/ideas/' + version
  mkdirSync(join(main, folder), { recursive: true })
  writeFileSync(join(main, folder, 'index.html'), '')
  writeFileSync(
    join(main, folder, 'version.json'),
    JSON.stringify({
      version: { id: version, idea: 'Studioskizze', createdAt: '2026-01-01T00:00:00Z', path: folder + '/index.html' }
    })
  )
  assert.equal(call('list')[0].title, 'Studioskizze')
  const start = ['start', '--id', 'suche']
  const first = call(...start, '--title', title)
  assert.equal(git('rev-parse', 'idea/suche^'), git('rev-parse', 'origin/main'))
  assert.equal(git('branch', '--show-current'), 'main')
  assert.equal(git('ls-remote', 'origin', 'refs/heads/idea/suche'), '')
  const record = () => parseRecordFile(readFileSync(join(first.worktree, first.pr), 'utf8'))
  assert.equal(record().meta.arbeitsstand, first.context)
  assert.equal(record().meta.github, null)
  const description = record().description
  assert.match(description, /^## Worum es geht\n\n\*\*Was:\*\* Schneller suchen\n\n\*\*Nutzen:\*\*\n\n\*\*Outcome:\*\*\n/)
  assert.match(description, /<summary>Für Reviewer<\/summary>\n\n- Idee `/)
  assert.doesNotMatch(description, /<!--/)
  assert.equal(call('list')[0].id, first.id)
  assert.equal(first.links.length, 3)
  const file = join(dir, 'plan.json')
  writeFileSync(file, JSON.stringify(plan))
  const next = call(...start, '--plan', file)
  assert.equal(next.context, first.context)
  const ticket = '.scratch/suche/issues/01-ablauf.md'
  assert.ok(next.links.some((l) => l.kind === 'ticket' && l.ref === ticket && l.status === 'current'))
  assert.match(record().description, /## Tickets\s+- .*01-ablauf.md/)
  assert.match(readFileSync(join(first.worktree, '.scratch/suche/spec.md'), 'utf8'), /epic: "navigation"/)
  const existing = { feature: 'suche', tickets: [{ file: '01-ablauf.md' }] }
  writeFileSync(file, JSON.stringify(existing))
  const again = call(...start, '--plan', file)
  assert.equal(again.links.length, next.links.length)
  assert.equal(record().description.split(ticket).length, 2)
  assert.throws(() => board(first.worktree, { ...existing, epic: 'fremd' }))
  assert.throws(() => board(first.worktree, { feature: '../fremd' }))
  assert.throws(() => board(first.worktree, { feature: 'suche', tickets: [{ file: '02-fehlt.md' }] }))
  assert.throws(() =>
    board(first.worktree, { feature: 'suche', tickets: [{ ...plan.tickets[0], file: '01-anders.md' }] })
  )
  writeFileSync(file, JSON.stringify(plan))
  const ready = call('start', '--id', 'filter', '--title', 'Suchfilter', '--plan', file)
  assert.notEqual(ready.context, first.context)
  assert.equal(ready.epic, 'navigation')
  assert.ok(ready.links.some((l) => l.kind === 'feature' && l.ref === '.scratch/suche'))
  assert.ok(ready.links.some((l) => l.kind === 'ticket' && l.ref === ticket))
  assert.equal(call('list').length, 3)
})
