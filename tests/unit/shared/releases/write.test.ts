/** Der Text einer Release-Datei nach dem Schreiben (releases/03): nur geänderte Felder, der Rest Zeichen für Zeichen. */
import { describe, expect, it } from 'vitest'
import type { ReleaseChange } from '@src/shared/releases/change'
import { readRelease } from '@src/shared/releases/read'
import { changedRelease, newRelease } from '@src/shared/releases/write'

const FILE = '0.2.0-beta.1.md'

/** Mit allem, was ein Neuschreiben des ganzen Kopfs glätten würde: Abstände, Einrückung, Leerzeilen, fremde Schlüssel. */
const SOURCE = `---
schema_version: 1
version:   "0.2.0-beta.1"   # fest
name: "Releases im Backlog" # Arbeitstitel
planned_release_date: '2027-01-15'
release_date: ""

# Der Umfang
status: "in-progress"
scope:
- epic: "releasing-and-publishing"   # ganz
- feature: "updates"
# einzeln
- ticket: "workflow-board/88"
team:   {lead: anna,  size: 3}
criteria:
    - title: "Pakete veröffentlichen"
      ticket: "release/02"
    - title: "Lizenzhinweise geprüft" # von Hand
      done: false
      owner: ben
# Ende
---

# 0.2.0-beta.1: Releases im Backlog

Ziel.
`

const change = (fields: ReleaseChange['fields'], releaseNotes?: string): Omit<ReleaseChange, 'hash'> => ({
  fileName: FILE,
  fields,
  ...(releaseNotes === undefined ? {} : { releaseNotes })
})

/** Der neue Text; eine Ablehnung lässt den Test scheitern. */
function written(source: string, ...rest: Parameters<typeof change>): string {
  const next = changedRelease(source, change(...rest))
  if ('reason' in next) throw new Error(next.reason)
  return next.text
}

/** Die Zeilen, die nur in einem der beiden Texte stehen. */
function lineChanges(before: string, after: string): { gone: string[]; added: string[] } {
  const [old, next] = [before.split('\n'), after.split('\n')]
  return { gone: old.filter((line) => !next.includes(line)), added: next.filter((line) => !old.includes(line)) }
}

const inFile = (source: string, from: string, to: string): string => {
  expect(source).toContain(from)
  return source.replace(from, to)
}

const CRLF = `\uFEFF${SOURCE.replace(/\n/g, '\r\n')}`

describe('changedRelease: Felder', () => {
  it.each<[string, ReleaseChange['fields'], string, string]>([
    ['name', { name: 'Neu' }, 'name: "Releases im Backlog" #', 'name: "Neu" #'],
    ['name leeren', { name: null }, 'name: "Releases im Backlog" #', 'name: "" #'],
    ['planned_release_date', { plannedReleaseDate: '2027-02-01' }, "'2027-01-15'", "'2027-02-01'"],
    ['release_date', { releaseDate: '2027-01-20' }, 'release_date: ""', 'release_date: "2027-01-20"'],
    ['status', { status: 'cancelled' }, 'status: "in-progress"', 'status: "cancelled"'],
    ['shipped', { shipped: ['releases/02'] }, '# Ende\n---', '# Ende\nshipped:\n  - "releases/02"\n---'],
    ['follow_ups', { followUps: ['updates/07'] }, '# Ende\n---', '# Ende\nfollow_ups:\n  - "updates/07"\n---']
  ])('%s: ändert nur seine Zeilen, auch mit CRLF und BOM', (_name, fields, from, to) => {
    expect(written(SOURCE, fields)).toBe(inFile(SOURCE, from, to))
    const crlf = (text: string) => text.replace(/\n/g, '\r\n')
    expect(written(CRLF, fields)).toBe(inFile(CRLF, crlf(from), crlf(to)))
  })

  it('scope: gleiche Einträge behalten ihre Kommentare, entfernte gehen, neue kommen dazu', () => {
    const scope = [
      { kind: 'epic', id: 'releasing-and-publishing' },
      { kind: 'ticket', id: 'workflow-board/88' },
      { kind: 'ticket', id: 'releases/03' }
    ]
    const after = written(SOURCE, { scope })
    expect(lineChanges(SOURCE, after)).toEqual({
      gone: ['- epic: "releasing-and-publishing"   # ganz', '- feature: "updates"'],
      added: ['- epic: "releasing-and-publishing" # ganz', '- ticket: "releases/03"']
    })
    expect(after).toContain('# einzeln\n- ticket: "workflow-board/88"\n- ticket: "releases/03"\nteam:   {lead')
  })

  it('criteria: abhaken ändert nur done; ein fremder Schlüssel im Eintrag bleibt', () => {
    const criteria = [
      { title: 'Pakete veröffentlichen', ticket: 'release/02' },
      { title: 'Lizenzhinweise geprüft', done: true }
    ]
    expect(lineChanges(SOURCE, written(SOURCE, { criteria }))).toEqual({
      gone: ['      done: false'],
      added: ['      done: true']
    })
  })

  it('criteria: von Hand abgehakt auf ein Ticket umgestellt, und zurück', () => {
    const criteria = [{ title: 'Lizenzhinweise geprüft', ticket: 'release/03' }]
    const after = written(SOURCE, { criteria })
    expect(after).toContain('ticket: "release/03"')
    expect(after).toContain('owner: ben')
    const back = written(after, { criteria: [{ title: 'Lizenzhinweise geprüft', done: true }] })
    expect(readRelease(FILE, back)).toMatchObject({
      state: 'valid',
      release: { criteria: [{ title: 'Lizenzhinweise geprüft', done: true }] }
    })
  })

  it('eine leere Liste bekommt Einträge in Blockform und wird wieder leer', () => {
    const fresh = newRelease({ version: '1.0.0', name: null, plannedReleaseDate: null })
    if ('reason' in fresh) throw new Error(fresh.reason)
    const edit = (text: string, scope: { kind: string; id: string }[]) => {
      const next = changedRelease(text, { fileName: '1.0.0.md', fields: { scope } })
      return 'text' in next ? next.text : next.reason
    }
    const filled = edit(fresh.text, [{ kind: 'feature', id: 'updates' }])
    expect(filled).toContain('scope:\n  - feature: "updates"\n---')
    expect(readRelease('1.0.0.md', edit(filled, []))).toMatchObject({ state: 'valid', release: { scope: [] } })
  })

  it('gleiche Werte und eine leere Änderung lassen die Datei Zeichen für Zeichen gleich', () => {
    const read = readRelease(FILE, CRLF)
    if (read.state !== 'valid') throw new Error(read.state)
    const { name, plannedReleaseDate, status, scope, shipped, criteria, followUps } = read.release
    const same = {
      ...{ name: name ?? null, plannedReleaseDate: plannedReleaseDate ?? null, releaseDate: null, status },
      ...{ scope: [...scope], shipped: [...shipped], criteria: [...criteria], followUps: [...followUps] }
    }
    expect(written(CRLF, same)).toBe(CRLF)
    expect(written(CRLF, {})).toBe(CRLF)
  })

  it('ein Kopf aus einer Zeile mit CRLF bekommt neue Schlüssel mit CRLF', () => {
    const head = '---\r\nversion: "0.2.0-beta.1"\r\n'
    expect(written(`${head}---\r\n`, { name: 'Neu' })).toBe(`${head}name: "Neu"\r\n---\r\n`)
  })

  it('mehrere Felder zugleich, auch in einem Kopf in Klammern', () => {
    const flow = '---\n{version: "0.2.0-beta.1", status: planned}\n---\n'
    expect(readRelease(FILE, written(flow, { name: 'Neu', status: 'in-progress' }))).toMatchObject({
      state: 'valid',
      release: { name: 'Neu', status: 'in-progress' }
    })
  })
})

describe('changedRelease: Ablehnungen', () => {
  const refused = (source: string, ...rest: Parameters<typeof change>) => changedRelease(source, change(...rest))

  it.each<[string, ReleaseChange['fields']]>([
    ['ein Tag, den es nicht gibt', { plannedReleaseDate: '2027-02-30' }],
    ['ein Name aus Leerzeichen', { name: '  ' }],
    ['ein zu langer Name', { name: 'x'.repeat(201) }],
    ['ein unbekannter Status', { status: 'fertig' }],
    ['eine unbekannte Art im Umfang', { scope: [{ kind: 'milestone', id: 'm1' }] }],
    ['ein Ticket ohne Nummer', { scope: [{ kind: 'ticket', id: 'releases' }] }],
    ['eine Kennung in shipped ohne Bereich', { shipped: ['02'] }],
    ['eine Kennung in follow_ups ohne Bereich', { followUps: ['07'] }],
    ['ein Kriterium ohne Titel', { criteria: [{ title: '', done: true }] }],
    ['veröffentlicht ohne Datum (D4)', { status: 'released' }]
  ])('%s ergibt invalid-fields', (_name, fields) => {
    expect(refused(SOURCE, fields)).toEqual({ reason: 'invalid-fields' })
  })

  it('ein ungültiges Feld, das niemand ändert, bleibt und hält das Schreiben nicht auf', () => {
    const source = inFile(SOURCE, "'2027-01-15'", 'bald')
    expect(written(source, { name: 'Neu' })).toBe(inFile(source, '"Releases im Backlog" #', '"Neu" #'))
  })

  it.each([
    ['ohne Frontmatter', '# Nur Text\n'],
    ['mit neuerer Fassung', inFile(SOURCE, 'schema_version: 1', 'schema_version: 2')],
    ['mit einem Alias', inFile(SOURCE, 'size: 3}', 'size: &a 3, b: *a}')]
  ])('eine ungültige Datei (%s) ergibt invalid-file', (_name, source) => {
    expect(refused(source, { name: 'Neu' })).toEqual({ reason: 'invalid-file' })
  })

  const RELEASED = SOURCE.replace('"in-progress"', '"released"').replace(
    'release_date: ""',
    'release_date: "2027-01-20"'
  )

  it.each<[string, ReleaseChange['fields']]>([
    ['name', { name: 'Neu' }],
    ['planned_release_date', { plannedReleaseDate: null }],
    ['release_date', { releaseDate: '2027-01-21' }],
    ['status', { status: 'planned' }],
    ['scope', { scope: [] }],
    ['shipped', { shipped: [] }],
    ['criteria', { criteria: [] }],
    ['name neben follow_ups', { followUps: ['updates/07'], name: 'Neu' }]
  ])('ein veröffentlichtes Release nimmt %s nicht an', (_name, fields) => {
    expect(refused(RELEASED, fields)).toEqual({ reason: 'released' })
  })

  it('schreibt beim Veröffentlichen auch eine leere Liste `shipped`: Nichts ausgeliefert ist eine Aussage', () => {
    const fields = { status: 'released', releaseDate: '2027-01-20', shipped: [] }
    expect(written(SOURCE, fields)).toBe(inFile(RELEASED, '# Ende\n---', '# Ende\nshipped: []\n---'))
  })

  it('ein veröffentlichtes Release nimmt follow_ups und die Release Notes an (Festlegung 12)', () => {
    const after = written(RELEASED, { followUps: ['updates/07'] }, '- Neu')
    expect(after).toBe(
      `${inFile(RELEASED, '# Ende\n---', '# Ende\nfollow_ups:\n  - "updates/07"\n---')}\n## Release Notes\n\n- Neu\n`
    )
  })
})

describe('changedRelease: Release Notes', () => {
  const both = (source: string, notes: string): string => {
    const after = written(source, {}, notes)
    const crlf = `\uFEFF${source.replace(/\n/g, '\r\n')}`
    expect(written(crlf, {}, notes)).toBe(`\uFEFF${after.replace(/\n/g, '\r\n')}`)
    return after
  }

  it('fehlt der Abschnitt, steht er danach am Ende', () => {
    expect(both(SOURCE, '### Neu\n\n- A\n')).toBe(`${SOURCE}\n## Release Notes\n\n### Neu\n\n- A\n`)
    expect(both(SOURCE.trimEnd(), '- A')).toBe(`${SOURCE}\n## Release Notes\n\n- A\n`)
    expect(both(SOURCE, '')).toBe(SOURCE)
  })

  it('steht er am Ende, ersetzt es nur seinen Text', () => {
    const source = `${SOURCE}\n## Release Notes\n\n### Neu\n\n- Alt\n`
    expect(both(source, '- B')).toBe(`${SOURCE}\n## Release Notes\n\n- B\n`)
    expect(both(`${SOURCE}\n## Release Notes`, '- B')).toBe(`${SOURCE}\n## Release Notes\n\n- B\n`)
    expect(both(source, '### Neu\n\n- Alt')).toBe(source)
  })

  it('steht er zwischen zwei Überschriften, bleibt alles davor und danach', () => {
    const around = (notes: string) => `${SOURCE}\n## Ziel\n\nA  \n\n## Release Notes\n${notes}\n\n\n## Danach\n\nB\n`
    expect(both(around('- Alt\n\n### Behoben\n\n- X'), '- B')).toBe(around('- B'))
    expect(both(around('- Alt'), '')).toBe(`${SOURCE}\n## Ziel\n\nA  \n\n## Release Notes\n\n## Danach\n\nB\n`)
  })

  it('eine Überschrift in einem Code-Block beendet den Abschnitt nicht und eröffnet keinen', () => {
    const source = `${SOURCE}\n\`\`\`md\n## Release Notes\n\`\`\`\n\n## Release Notes\n\n\`\`\`\n## x\n\`\`\`\n`
    expect(both(source, '- B')).toBe(`${SOURCE}\n\`\`\`md\n## Release Notes\n\`\`\`\n\n## Release Notes\n\n- B\n`)
  })

  it.each(['## Danach', '# Titel', 'a\n\n## Danach\nb', '```\noffen'])(
    'ein Text, der aus dem Abschnitt fiele, ergibt invalid-fields: %j',
    (notes) => {
      expect(changedRelease(SOURCE, change({}, notes))).toEqual({ reason: 'invalid-fields' })
    }
  )

  it('eine Datei über der Größe, die Minimap liest, entsteht nicht', () => {
    expect(changedRelease(SOURCE, change({}, 'x'.repeat(1_000_000)))).toEqual({ reason: 'invalid-fields' })
  })
})

describe('newRelease', () => {
  it('schreibt schema_version 1, die Felder in Anführungszeichen und eine Überschrift', () => {
    expect(
      newRelease({ version: '0.2.0-beta.1', name: ' Mein  "Release" ', plannedReleaseDate: '2027-01-15' })
    ).toEqual({
      text: `---
schema_version: 1
version: "0.2.0-beta.1"
name: "Mein \\"Release\\""
planned_release_date: "2027-01-15"
release_date: ""
status: "planned"
scope: []
---

# 0.2.0-beta.1: Mein "Release"
`
    })
    expect(newRelease({ version: '1.0.0', name: null, plannedReleaseDate: null })).toMatchObject({
      text: expect.stringMatching(/name: ""\nplanned_release_date: ""[\s\S]*\n# 1\.0\.0\n$/)
    })
  })

  it('lehnt eine Version ab, die kein SemVer ist, und ungültige Werte', () => {
    for (const version of ['1.0', 'v1.0.0', '1.0.0+b', '../1.0.0', ''])
      expect(newRelease({ version, name: null, plannedReleaseDate: null })).toEqual({ reason: 'invalid-version' })
    expect(newRelease({ version: '1.0.0', name: null, plannedReleaseDate: '2027-13-01' })).toEqual({
      reason: 'invalid-fields'
    })
  })
})
