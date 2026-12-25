import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { writeRecord, newRecord } from '@src/main/pull-requests/records'
import { parseRecord } from '@src/shared/pull-request-record'
import { combine, loadState, remember, reorder } from '@src/main/pull-requests/state'

import { memoryAppData } from '@tests/fakes/app-data'
const draft = {
  contextId: 'work',
  title: 'Müller',
  description: 'Zwei\nZeilen',
  base: 'main',
  branch: 'feature/csv',
  tickets: ['.scratch/a/issues/01-csv.md']
}
describe('PR-Datensatz', () => {
  it('bewahrt fremde Felder und lokale Abschnitte bei Stufenwechsel', () => {
    const pr = newRecord('csv', draft)
    const text = writeRecord(pr).replace('schema_version: 3', 'schema_version: 3\nextra: ja') + '\n## Übergaben\nBeleg'
    const parsed = parseRecord(text)
    expect(parsed?.item).toMatchObject({ ...draft, description: expect.stringContaining(draft.description) })
    expect(writeRecord({ ...pr, stage: 'design' }, parsed)).toContain('extra: ja')
    expect(writeRecord(pr, parsed)).toContain('## Übergaben\nBeleg')
  })
  it('behält beim Schreiben alle GitHub-Zuweisungen und lokale Übergaben', () => {
    const source = [
      '---',
      'schema_version: 3',
      'id: csv',
      'title: Test',
      'github:',
      '  number: 7',
      '  url: https://github.com/x/y/pull/7',
      '  state: open',
      '  assignees: [Kim, Alex]',
      '---',
      '## Übergaben',
      'Beleg'
    ].join('\n')
    const record = parseRecord(source)!
    expect(record.item.assignees).toEqual(['Kim', 'Alex'])
    const text = writeRecord(record.item, record)
    expect(text).not.toContain('owner:')
    expect(text).toContain('## Übergaben')
    expect(parseRecord(text)?.meta.github?.assignees).toEqual(['Kim', 'Alex'])
  })
  it('liest bestehende lokale Notizen aus Fassung 2', () => {
    const source = '---\nschema_version: 2\nid: csv\ntitle: Test\nowner: Kim\n---\n'
    expect(parseRecord(source)?.item.assignees).toEqual(['Kim'])
  })
  it('ignoriert fremde Dateiversionen und vertraut keinem Pfad im Dokument', () => {
    const raw = writeRecord(newRecord('csv', draft))
    expect(parseRecord(raw.replace('schema_version: 3', 'schema_version: 7'))).toBeUndefined()
    expect(parseRecord(raw.replace('worktree: null', 'worktree: /tmp'))?.item.worktree).toBeNull()
  })
  it('tauscht im Filter nur die sichtbaren Ränge und lehnt unbekannte oder doppelte IDs ab', () => {
    expect(reorder(['a', 'b', 'c', 'd'], ['d', 'a'])).toEqual(['d', 'b', 'c', 'a'])
    expect(reorder(['a', 'b'], ['x'])).toBeUndefined()
    expect(reorder(['a', 'b'], ['a', 'a'])).toBeUndefined()
  })
})

it('behält beim Abgleich die lokale Auswahl, auch bei fremdem Ticketabschnitt', () => {
  const original = parseRecord(writeRecord(newRecord('csv', draft)))!
  for (const description of ['Ohne Abschnitt', '## Tickets\n\n- `.scratch/b/issues/77-fremd.md`\n\n## Ziel\nInhalt']) {
    const next = parseRecord(writeRecord({ ...original.item, description }, original))
    expect(next?.item.tickets).toEqual(draft.tickets)
  }
  const edited = parseRecord(writeRecord({ ...original.item, tickets: ['.scratch/b/issues/02-neu.md'] }, original))
  expect(edited?.item.tickets).toEqual(['.scratch/b/issues/02-neu.md'])
})

it('ändert Tickets in der Form der Vorlage, ohne Bild, Outcome und eingeklappte Teile zu berühren', () => {
  const template = readFileSync('PULL_REQUEST_TEMPLATE.md', 'utf8').replaceAll('\r\n', '\n')
  const picture = '![Entwurf](https://raw.githubusercontent.com/o/r/abc/entwurf.png)\n\n'
  const description = template.replace(
    '## Tickets\n',
    `${picture}## Tickets\n\n- \`.scratch/a/issues/01-csv.md\` · gebaut\n`
  )
  const original = parseRecord(writeRecord({ ...newRecord('csv', draft), description }))!
  expect(original.item.tickets).toEqual(draft.tickets)
  const next = parseRecord(writeRecord({ ...original.item, tickets: ['.scratch/b/issues/02-neu.md'] }, original))!
  expect(next.item.tickets).toEqual(['.scratch/b/issues/02-neu.md'])
  const [before, after] = [original, next].map((one) => one.item.description.split(/^## /m))
  expect(after!.filter((s) => !s.startsWith('Tickets'))).toEqual(before!.filter((s) => !s.startsWith('Tickets')))
})

it('erhält lokale Session, entfernte Markierung, Rang und Befunde beim Verknüpfen', () => {
  const state = loadState(jsonPullRequests(memoryAppData().appData), 'p')!
  const platform = {
    kind: 'github' as const,
    number: 1,
    url: 'https://github.com/x/y/pull/1',
    author: 'test',
    repository: 'x/y',
    draft: false,
    head: 'h',
    labels: []
  }
  const local = { ...newRecord('local', draft), platform, sessions: ['abc'] }
  const remote = {
    ...local,
    id: 'remote',
    local: false,
    favorite: true,
    notes: [{ head: 'h', text: 'noch offen', createdAt: 2, resolved: false }]
  }
  state.remote = [remote]
  state.order = ['remote', 'other', 'local']
  remember(state, local)
  remember(state, remote)
  const items = combine(state, [local])
  expect(items).toHaveLength(1)
  expect(items[0]).toMatchObject({ favorite: true, notes: remote.notes, sessions: ['abc'] })
  expect(state.order).toEqual(['local', 'other'])
  expect(combine(state, [local])[0]?.notes).toHaveLength(1)
  expect(local.notes).toHaveLength(0)
})
