/** Der Datensatz eines mit Azure DevOps gekoppelten PRs (azure-devops/10): Fassung 4, und wann er ungültig ist. */
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { parse } from 'yaml'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import { parseRecord } from '@src/shared/pull-request-record'
import type { PrPlatform } from '@src/shared/pr-platform'

const head = 'a'.repeat(40)
const azure: PrPlatform = {
  kind: 'azure-devops',
  repository: 'nordlicht/Nordlicht App/app',
  number: 12,
  url: 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app/pullrequest/12',
  draft: true,
  head,
  labels: ['stage:design'],
  author: 'Alex Süd',
  own: true
}
const github: PrPlatform = {
  kind: 'github',
  repository: 'x/y',
  number: 7,
  url: 'https://github.com/x/y/pull/7',
  draft: false,
  head,
  labels: ['P1'],
  author: 'ann'
}
const local = {
  ...newRecord('csv', {
    contextId: 'c',
    title: 'CSV',
    description: 'Text',
    tickets: [],
    branch: 'feature/csv',
    base: 'main'
  }),
  assignees: ['Kim', 'Rae']
}
const metaOf = (text: string) => parse(text.split('\n---\n')[0]!.slice(4)) as Record<string, unknown>
const paired = (from = writeRecord(local)) => writeRecord({ ...local, platform: azure }, parseRecord(from))

describe('Datensatz mit Azure DevOps', () => {
  it('nennt Fassung 4 und nur, was zum Wiederfinden nötig ist; lokale Zuweisungen bleiben', () => {
    const text = paired()
    expect(metaOf(text)).toMatchObject({
      schema_version: 4,
      assignees: ['Kim', 'Rae'],
      github: null,
      azure_devops: { repository: azure.repository, number: 12, state: 'open', draft: true, head_sha: head }
    })
    expect(Object.keys(metaOf(text)['azure_devops'] as object)).toHaveLength(5)
    expect(text).not.toMatch(/Alex|dev\.azure\.com/)
    const { own: _own, ...shown } = azure
    expect(parseRecord(text)?.item).toMatchObject({
      assignees: ['Kim', 'Rae'],
      merged: false,
      closed: false,
      platform: { ...shown, labels: [], author: '' }
    })
  })
  it('hebt auch einen Datensatz der Fassung 2 an und behält fremde Felder', () => {
    const old = '---\nschema_version: 2\nid: csv\ntitle: CSV\nowner: Kim\nextra: ja\n---\n'
    const text = writeRecord({ ...parseRecord(old)!.item, platform: azure }, parseRecord(old))
    expect(metaOf(text)).toMatchObject({ schema_version: 4, assignees: ['Kim'], extra: 'ja' })
  })
  it('geht nach dem Lösen auf Fassung 3 zurück, ohne Block', () => {
    const text = writeRecord({ ...local, platform: null }, parseRecord(paired()))
    expect(metaOf(text)).toMatchObject({ schema_version: 3, github: null, assignees: ['Kim', 'Rae'] })
    expect(text).not.toContain('azure_devops')
    expect(parseRecord(text)?.item.platform).toBeNull()
  })
  it('behält die Zeit des Merges nur für denselben PR', () => {
    const text = paired().replace('  state: open', "  state: merged\n  merged_at: '2026-12-24T10:00:00Z'")
    const read = parseRecord(text)!
    expect(read.item).toMatchObject({ merged: true, closed: true })
    expect(writeRecord(read.item, read)).toContain('merged_at: 2026-12-24T10:00:00Z')
    expect(writeRecord(read.item, read)).not.toMatch(/local_merged_at: [^n]/)
    const other = { ...read.item, platform: { ...azure, number: 13 } }
    expect(writeRecord(other, read)).not.toContain('merged_at: 2026-12-24T10:00:00Z')
    expect(writeRecord({ ...other, merged: false, closed: false }, read)).not.toMatch(/^ +merged_at/m)
  })
  it('schreibt einen unbekannten Commit so, dass der Datensatz lesbar bleibt', () => {
    const text = writeRecord({ ...local, platform: { ...azure, head: '' } })
    expect(parseRecord(text)?.item.platform?.head).toBe('')
  })
  it('lässt GitHub bei Fassung und Aufbau, auch neben Fassung 2', () => {
    const text = writeRecord({ ...local, platform: github })
    expect(metaOf(text)['schema_version']).toBe(3)
    expect(text).not.toContain('azure_devops')
    const two = text.replace('schema_version: 3', 'schema_version: 2')
    expect(writeRecord({ ...local, platform: github }, parseRecord(two))).toContain('schema_version: 2')
  })
  it('ist für eine Fassung ungültig, die nur 2 und 3 kennt', () => {
    const before = v.looseObject({ schema_version: v.picklist([2, 3]) })
    expect(v.is(before, metaOf(paired()))).toBe(false)
    expect(v.is(before, metaOf(writeRecord(local)))).toBe(true)
  })

  const change = (from: string, to: string) => {
    const text = paired()
    if (!text.includes(from)) throw Error(from)
    return text.replace(from, () => to)
  }
  it('bleibt bei einem Verweis im YAML ungelesen, wie jede Akte (KIT-13)', () => {
    expect(parseRecord(change('branch: feature/csv', 'branch: &b feature/csv\nfremd: *b'))).toBeUndefined()
  })
  it('nennt Fehler im YAML und verliert den Block dabei nie still', () => {
    const doubled = parseRecord(change('github: null', 'github: null\ngithub: null'))
    expect(doubled).toMatchObject({ faultyYaml: true, item: { platform: { kind: 'azure-devops', number: 12 } } })
    expect(parseRecord(change('azure_devops:', 'azure_devops: null\nazure_devops:'))?.item.platform).not.toBeNull()
  })
  it.each([
    ['ein Block in Fassung 3', change('schema_version: 4', 'schema_version: 3')],
    ['ein Block in Fassung 2', change('schema_version: 4', 'schema_version: 2')],
    ['Fassung 4 ohne Block', change('azure_devops:', 'anders:')],
    ['Fassung 4 mit leerem Block', writeRecord(local).replace('schema_version: 3', 'schema_version: 4\nazure_devops:')],
    [
      'ein leerer Block in Fassung 3',
      writeRecord(local).replace('schema_version: 3', 'schema_version: 3\nazure_devops:')
    ],
    ['auch ein Block für GitHub', change('github: null', 'github:\n  number: 7\n  url: u\n  state: open')],
    ['eine Adresse als Repository', change(azure.repository, 'https://evil.example/a/b')],
    ['ein Repository mit @', change(azure.repository, 'nordlicht/Nordlicht App/@geheim.txt')],
    ['ein Repository aus Punkten', change(azure.repository, 'nordlicht/Nordlicht App/..')],
    ['eine Organisation mit Punkt', change(azure.repository, 'evil.example/Nordlicht App/app')],
    ['ein zu kurzer Name', change(azure.repository, 'nordlicht/app')],
    ['die Nummer 0', change('number: 12', 'number: 0')],
    ['eine Nummer als Text', change('number: 12', 'number: "12"')],
    ['eine Nummer mit Komma', change('number: 12', 'number: 1.5')],
    ['ein unbekannter Zustand', change('state: open', 'state: seltsam')],
    ['ein Commit, der keiner ist', change('head_sha: ' + head, 'head_sha: --upload-pack=x')]
  ])('macht %s den ganzen Datensatz ungültig, nie ungekoppelt', (_name, text) => {
    expect(parseRecord(text)).toBeUndefined()
  })
})
