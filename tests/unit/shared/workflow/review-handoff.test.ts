import { it, expect } from 'vitest'
import { handoffItems, chooseItem, prepareHandoff } from '@src/shared/workflow/review-handoff'
import { ticket } from '@tests/unit/builders'
import { uid } from '@tests/fakes/review-threads'
import { bugMarkdown, reviewBugs } from '@src/shared/workflow/review-bug'
const source = ticket()
const file = {
  id: uid(1),
  hash: 'a'.repeat(64),
  name: 'Nachweis.png',
  src: 'assets/01-proof-' + uid(1) + '-1.png',
  mime: 'image/png' as const,
  size: 100
}
const point = {
  pointId: 'criterion:0',
  revision: 'head',
  anchorKey: '#1',
  target: 'point' as const,
  text: 'Vergleich',
  files: [file]
}
const note = {
  id: uid(2),
  revision: 'head',
  kind: 'objection',
  text: 'Falsch',
  status: 'open',
  version: 1,
  anchor: { kind: 'criterion', key: '#1' }
} as const
const bug = ticket({
  path: '.scratch/alpha/issues/02-bug.md',
  number: '02',
  type: 'bug',
  title: 'Dialog zu breit',
  markdown: bugMarkdown('# 02: Fehler', {
    ...point,
    requestId: uid(3),
    path: source.path,
    pointTitle: 'Breite',
    assets: [file.src]
  })
})
const bugs = reviewBugs([bug], source.path)
it('wählt gemeinsame Dateien nur einmal und entfernt sie nach Abwahl der letzten Quelle', () => {
  const items = handoffItems([note], bugs, [point, { ...point, text: '', target: 'objection' }])
  const selected = items.filter((item) => item.selected).map((item) => item.key)
  expect(prepareHandoff(items, selected)).toMatchObject({
    bugs: [{ path: bug.path }],
    proofs: [{ text: 'Vergleich' }],
    assets: [{ id: file.id }]
  })
  const without = chooseItem(items, selected, items.find((i) => i.kind === 'bug')!.key, false)
  expect(prepareHandoff(items, without)).toMatchObject({ bugs: [], assets: [{ id: file.id }] })
  const none = chooseItem(items, without, items.find((i) => i.kind === 'note')!.key, false)
  expect(prepareHandoff(items, none)).toBeUndefined()
})
it('zieht nach Rücknahme weder Bug, Beleg noch gewöhnliche Notiz automatisch heran', () => {
  const items = handoffItems(
    [
      { ...note, kind: 'note' },
      { ...note, id: uid(4), kind: 'note', text: 'Allgemein' }
    ],
    bugs,
    [point]
  )
  expect(items.some((i) => i.selected)).toBe(false)
})
