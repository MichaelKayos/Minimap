// Ein Pull Request zum Lesen (remote-control/12): Wörter für Zustände, begrenzte Größe und benannte Kürzung.
import { describe, expect, it } from 'vitest'
import { newRecord } from '@src/main/pull-requests/records'
import { glanceOf, viewOf } from '@src/main/pull-requests/view'
import { entryPath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { defaultConfig } from '@src/shared/workflow/config'
import type { PrPlatform } from '@src/shared/pr-platform'
import { readTicket } from '@src/shared/workflow/markdown'
import type { PrInspection, PullRequest } from '@src/shared/pull-requests'

const input = { title: 'CSV', description: 'Export', branch: 'csv', base: 'main', tickets: [], contextId: 'a' }
const platform: PrPlatform = {
  kind: 'github',
  number: 12,
  url: '',
  draft: true,
  head: 'a',
  labels: [],
  author: 'kim',
  repository: 'org/repo'
}
const pull = (part: Partial<PullRequest> = {}): PullRequest => ({ ...newRecord('csv', input), ...part })
const config = defaultConfig(messagesFor('de').workflow.defaultColumns, '', '', '')
const inspection: PrInspection = {
  head: 'a',
  base: 'b',
  diff: '',
  dirty: false,
  commits: ['a eins'],
  checks: [],
  comments: []
}
const view = (part: Partial<PrInspection>) => viewOf(pull(), [], config, { value: { ...inspection, ...part } })
const patchOf = (lines: number, width = 1) =>
  `@@ -0,0 +1,${lines} @@\n` + ('+' + 'x'.repeat(width) + '\n').repeat(lines)
const gitDiff = (path: string, patch: string) =>
  `diff --git a/${path} b/${path}\n--- /dev/null\n+++ b/${path}\n${patch}`

describe('Zeile', () => {
  it('nennt Nummer, Entwurf, CI und Blocker, ohne Arbeitskopie', () => {
    const signals = { ci: 'failed', requested: false, changesRequested: false, unresolved: 0, partial: false } as const
    const pr = pull({ platform: { ...platform, signals }, blockers: ['#9'], worktree: '/home/ich/csv', updatedAt: 5 })
    const glance = glanceOf(pr, [], config)
    expect(glance).toEqual({
      id: 'csv',
      number: 12,
      platform: 'github',
      title: 'CSV',
      stage: 'ideation',
      draft: true,
      review: false,
      blocked: true,
      blockers: ['#9'],
      ci: 'failed',
      updatedAt: 5
    })
  })
  it('zählt als gebaut, was in der Prüfspalte steht oder geschlossen ist, von allen genannten', () => {
    const at = (text: string) => {
      const path = entryPath('.scratch/export/issues/04-csv.md')
      return { path, ticket: readTicket(path, text, 'h') }
    }
    const tickets = [
      at('---\nstage: verify\n---\n\n# 04: A\n\n**Status:** ready-for-agent\n'),
      at('# 04: A\n\n**Status:** resolved\n'),
      at('---\nstage: build\n---\n\n# 04: A\n\n**Status:** ready-for-agent\n'),
      { path: 'weg', ticket: undefined }
    ]
    expect(glanceOf(pull(), tickets, config).progress).toEqual({ built: 2, total: 4 })
    expect(glanceOf(pull(), [], config)).not.toHaveProperty('progress')
  })
  it.each([
    [['autopilot'], 'queued'],
    [['autopilot', 'autopilot:running'], 'running'],
    [['autopilot', 'autopilot:running', 'autopilot:question'], 'question'],
    [['blocked'], undefined]
  ] as const)('liest aus den Labels %j die Übergabe „%s“', (labels, handover) => {
    expect(glanceOf(pull({ platform: { ...platform, labels: [...labels] } }), [], config).handover).toBe(handover)
  })
  it('rät nichts, was es nicht weiß: unbekannte CI, Blocker nur als Label', () => {
    const pr = pull({ platform: { ...platform, labels: ['blocked'] }, blockers: ['blocked'] })
    const glance = glanceOf(pr, [], config)
    expect(glance).toMatchObject({ blocked: true, blockers: [] })
    expect(glance).not.toHaveProperty('ci')
  })
})

describe('Einzelheiten', () => {
  it('nennt je Ticket Bereich, Nummer, Titel und Spalte; ein unlesbares nur beim Dateinamen', () => {
    const path = entryPath('.scratch/export/issues/04-csv.md')
    const ticket = readTicket(path, '---\nstage: verify\n---\n\n# 04: CSV schreiben\n', 'h')
    const other = { path: '.scratch/export/issues/05-weg.md', ticket: undefined }
    const { tickets } = viewOf(pull({ tickets: [path, other.path] }), [{ path, ticket }, other], config, {
      reason: 'offline'
    })
    const title = config.columns.find(({ id }) => id === 'verify')!.title
    expect(tickets).toEqual({
      items: [{ name: 'export/04 CSV schreiben', state: title }, { name: 'export/05-weg' }],
      total: 2
    })
  })
  it.each([
    ['offline', 'offline'],
    ['signed-out', 'signed-out'],
    ['stale', 'stale'],
    ['unavailable', 'unavailable'],
    ['invalid', 'unavailable']
  ] as const)('behält bei „%s“ die lokalen Angaben und nennt den Grund', (reason, problem) => {
    const shown = viewOf(pull({ platform }), [], config, { reason })
    expect(shown).toMatchObject({ description: 'Export', branch: 'csv', base: 'main', author: 'kim', problem })
    expect(shown.files ?? shown.checks ?? shown.comments).toBeUndefined()
  })
  it('zeigt den lokalen Diff auch dann, wenn GitHub fehlt', () => {
    const shown = view({ diff: gitDiff('a.ts', patchOf(2)), remoteProblem: 'signed-out' })
    expect(shown).toMatchObject({ problem: 'signed-out', files: { total: 1, added: 2, removed: 0 } })
    expect(shown.checks).toBeUndefined()
  })
  it('nennt Gründe, die nur Azure DevOps kennt, als nicht verfügbar', () => {
    expect(viewOf(pull(), [], config, { reason: 'not-connected' })).toMatchObject({ problem: 'unavailable' })
    expect(view({ remoteProblem: 'timeout' })).toMatchObject({ problem: 'unavailable' })
    expect(view({ remoteProblem: 'differs' })).toMatchObject({ problem: 'differs' })
  })
  it('zeigt ohne Diff keine leere Dateiliste', () => {
    const shown = view({ diffMissing: true, commits: [], messages: [] })
    expect(shown.files ?? shown.commits).toBeUndefined()
    expect(shown.comments).toEqual({ items: [], total: 0 })
  })
  it('zeigt die volle Beschreibung der Plattform, die eigene eines Datensatzes aber zuerst', () => {
    const result = { value: { ...inspection, description: 'Voll' } }
    expect(viewOf(pull({ local: false }), [], config, result).description).toBe('Voll')
    expect(viewOf(pull({ local: true }), [], config, result).description).toBe('Export')
  })
  it('zeigt die Checks von Azure DevOps; unvollständig gelesen gelten sie nicht als bestanden', () => {
    const states = ['passed', 'stale', 'not-applicable', 'failed'] as const
    const checks = states.map((state) => ({ name: state, state }))
    expect(view({ checks, checksPassed: false }).checks?.map(({ state }) => state)).toEqual([
      'passed',
      'unknown',
      'skipped',
      'failed'
    ])
    expect(view({ checks }).checks).toHaveLength(4)
    expect(view({ checks: [{ name: 'Build', state: 'passed' }] }).checks).toBeUndefined()
    expect(view({ checks: [], checksPassed: false }).checks).toEqual([])
  })
  it('übersetzt Ergebnisse von Prüfungen und lässt Unbekanntes unbekannt', () => {
    const results = ['success', 'timed_out', 'in_progress', 'neutral', 'cancelled', 'erfunden']
    const { checks } = view({ runs: results.map((result) => ({ name: result, result, ms: 5 })) })
    expect(checks?.map(({ state }) => state)).toEqual([
      'passed',
      'failed',
      'running',
      'skipped',
      'cancelled',
      'unknown'
    ])
  })
  it('kürzt lange Diffs je Datei an einer Zeile und benennt es, auch bei wenigen langen Zeilen', () => {
    const diff = gitDiff('lang', patchOf(5000)) + gitDiff('breit', patchOf(10, 9000)) + gitDiff('kurz', patchOf(3))
    const [long, wide, short] = view({ diff }).files!.items
    expect(long).toMatchObject({ added: 5000, gap: 'cut' })
    expect(long!.patch.split('\n').length).toBeLessThanOrEqual(401)
    expect(wide).toMatchObject({ added: 10, gap: 'cut' })
    expect(wide!.patch.length).toBeLessThanOrEqual(20_000)
    expect(wide!.patch.endsWith('\n')).toBe(true)
    expect(short).not.toHaveProperty('gap')
  })
  it('begrenzt Dateien und Diff insgesamt, zählt aber alles', () => {
    const diff = Array.from({ length: 320 }, (_, i) => gitDiff(`datei${i}`, patchOf(300, 60))).join('')
    const { items, total, added } = view({ diff }).files!
    expect([items.length, total, added]).toEqual([300, 320, 96_000])
    expect(items.reduce((sum, { patch }) => sum + patch.length, 0)).toBeLessThanOrEqual(300_000)
    expect(items.at(-1)).toMatchObject({ patch: '', gap: 'large' })
  })
  it('nennt eine Datei ohne Diff und eine, deren Diff GitHub gekürzt hat', () => {
    const files = [
      { path: 'bild.png', added: 0, removed: 0, lines: 0, complete: false },
      { path: 'gross.ts', added: 9, removed: 0, lines: 2, complete: false }
    ]
    const { items } = view({ diff: 'bild.png\ngross.ts\n@@ -0,0 +1 @@\n+x', files, incomplete: true }).files!
    expect(items.map(({ path, gap }) => [path, gap])).toEqual([
      ['bild.png', 'none'],
      ['gross.ts', 'cut']
    ])
  })
  it('zeigt die jüngsten Kommentare in ihrer Folge und benennt gekürzte', () => {
    const messages = Array.from({ length: 130 }, (_, i) => ({ author: 'kim', body: `Nr. ${i}`, at: i }))
    const long = { author: 'alex', body: 'x'.repeat(5000), at: 500, place: 'a.ts:3' }
    const { items, total } = view({ messages: [long, ...messages] }).comments!
    expect([items.length, total]).toEqual([100, 131])
    expect(items[0]).toEqual({ author: 'kim', body: 'Nr. 31', at: 31 })
    expect(items.at(-1)).toMatchObject({ author: 'alex', place: 'a.ts:3', cut: true })
    expect(items.at(-1)!.body).toHaveLength(4000)
  })
  it('sagt bei der Grenze des lokalen Vergleichs „mindestens“', () => {
    expect(view({ commits: Array.from({ length: 100 }, () => 'a') }).commits).toEqual({ count: 100, more: true })
    expect(view({ commits: ['a'] }).commits).toEqual({ count: 1, more: false })
  })
  it('kürzt eine lange Beschreibung und benennt es', () => {
    const shown = viewOf(pull({ description: 'x'.repeat(30_000) }), [], config, { reason: 'offline' })
    expect(shown.description).toHaveLength(20_000)
    expect(shown.descriptionCut).toBe(true)
  })
})
