import { describe, expect, it } from 'vitest'
import { isOpenRelease, RELEASE_FIELDS, type ReleaseField } from '@src/shared/releases/model'
import { MAX_RELEASE_HEAD, readRelease } from '@src/shared/releases/read'
import { isReleaseVersion } from '@src/shared/releases/version'

const FILE = '0.2.0-beta.1.md'

/** Je Feld eine gültige Zeile der Frontmatter. */
const VALID: Record<ReleaseField, string> = {
  schema_version: 'schema_version: 1',
  version: 'version: "0.2.0-beta.1"',
  name: 'name: "Releases im Backlog"',
  planned_release_date: 'planned_release_date: "2027-01-15"',
  release_date: 'release_date: "2027-01-20"',
  status: 'status: "in-progress"',
  scope: 'scope:\n  - epic: "releasing-and-publishing"\n  - feature: "updates"\n  - ticket: "workflow-board/88"',
  shipped: 'shipped:\n  - "releases/02"\n  - "updates/04"',
  criteria:
    'criteria:\n  - title: "Pakete veröffentlichen"\n    ticket: "release/02"\n  - title: "Lizenzhinweise geprüft"\n    done: true',
  follow_ups: 'follow_ups:\n  - "updates/07"'
}

const BODY = '\n# 0.2.0-beta.1: Releases im Backlog\n\n## Release Notes\n\n- Neu\n'

/** Die Datei mit allen Feldern; `changes` ersetzt einzelne Zeilen, `undefined` lässt das Feld weg. */
function file(changes: Partial<Record<ReleaseField, string | undefined>> = {}): string {
  const lines = Object.values({ ...VALID, ...changes }).filter((line) => line !== undefined)
  return `---\n${lines.join('\n')}\n---\n${BODY}`
}

const FULL = {
  version: '0.2.0-beta.1',
  name: 'Releases im Backlog',
  plannedReleaseDate: '2027-01-15',
  releaseDate: '2027-01-20',
  status: 'in-progress',
  scope: [
    { kind: 'epic', id: 'releasing-and-publishing' },
    { kind: 'feature', id: 'updates' },
    { kind: 'ticket', id: 'workflow-board/88' }
  ],
  shipped: ['releases/02', 'updates/04'],
  criteria: [
    { title: 'Pakete veröffentlichen', ticket: 'release/02' },
    { title: 'Lizenzhinweise geprüft', done: true }
  ],
  followUps: ['updates/07'],
  body: BODY
}

/** Das gelesene Release; eine ungültige Datei lässt den Test scheitern. */
function readable(text: string) {
  const read = readRelease(FILE, text)
  if (read.state === 'invalid') throw new Error(read.reason)
  return { release: read.release, problems: read.state === 'partly-invalid' ? read.problems : [] }
}

describe('readRelease: Felder', () => {
  it('liest alle Felder und behält den Text darunter', () => {
    expect(readRelease(FILE, file())).toEqual({ state: 'valid', release: FULL })
  })

  it('liest eine Datei mit BOM und CRLF', () => {
    const read = readable(`\uFEFF${file().replace(/\n/g, '\r\n')}`)
    expect(read.release).toEqual({ ...FULL, body: BODY.replace(/\n/g, '\r\n') })
    expect(read.problems).toEqual([])
  })

  it('kommt mit der Version allein aus: fehlende Felder sind nicht gesetzt und kein Problem', () => {
    expect(readRelease(FILE, `---\n${VALID.version}\n---\n`)).toEqual({
      state: 'valid',
      release: {
        version: '0.2.0-beta.1',
        name: undefined,
        plannedReleaseDate: undefined,
        releaseDate: undefined,
        status: 'planned',
        scope: [],
        shipped: [],
        criteria: [],
        followUps: [],
        body: ''
      }
    })
  })

  it.each([
    ['schema_version', 'schema_version: "eins"', {}],
    ['name', 'name: [a]', { name: undefined }],
    ['planned_release_date', 'planned_release_date: "15.01.2027"', { plannedReleaseDate: undefined }],
    ['release_date', 'release_date: 2027', { releaseDate: undefined }],
    ['status', 'status: "fertig"', { status: 'planned' }],
    ['scope', 'scope: "updates"', { scope: [] }],
    ['shipped', 'shipped: { a: 1 }', { shipped: [] }],
    ['criteria', 'criteria: 3', { criteria: [] }],
    ['follow_ups', 'follow_ups: "updates/07"', { followUps: [] }]
  ] as const)('ein ungültiges %s gilt als nicht gesetzt, die übrigen Felder bleiben', (field, line, change) => {
    expect(readRelease(FILE, file({ [field]: line }))).toEqual({
      state: 'partly-invalid',
      release: { ...FULL, ...change },
      problems: [{ field, problem: 'invalid' }]
    })
  })

  it('lässt unbekannte Schlüssel unbeachtet', () => {
    expect(readRelease(FILE, file({ name: `${VALID.name}\nowner: "x"` }))).toEqual({ state: 'valid', release: FULL })
  })

  it('kennt genau die Felder der Spec', () => {
    expect([...RELEASE_FIELDS]).toEqual(Object.keys(VALID))
  })
})

describe('readRelease: Daten', () => {
  it.each(['release_date: ""', 'release_date:', undefined])(
    'ein leeres release_date (%s) ist nicht gesetzt',
    (line) => {
      const { release, problems } = readable(file({ release_date: line }))
      expect(release.releaseDate).toBeUndefined()
      expect(problems).toEqual([])
    }
  )

  it('liest ein Datum ohne Anführungszeichen als Zeichenkette', () => {
    expect(readable(file({ release_date: 'release_date: 2027-01-20' })).release.releaseDate).toBe('2027-01-20')
  })

  it.each(['2027-02-30', '2027-13-01', '2027-1-5', '2027-01-15T10:00'])('%s ist kein Datum', (date) => {
    expect(readable(file({ planned_release_date: `planned_release_date: "${date}"` })).problems).toEqual([
      { field: 'planned_release_date', problem: 'invalid' }
    ])
  })

  it('nimmt den Schalttag', () => {
    const { release } = readable(file({ planned_release_date: 'planned_release_date: "2028-02-29"' }))
    expect(release.plannedReleaseDate).toBe('2028-02-29')
  })

  it('„veröffentlicht“ ohne release_date ist teilweise ungültig', () => {
    const { release, problems } = readable(file({ status: 'status: released', release_date: 'release_date: ""' }))
    expect(release.status).toBe('released')
    expect(problems).toEqual([{ field: 'release_date', problem: 'missing' }])
  })

  it('„veröffentlicht“ mit ungültigem release_date nennt das Feld nur einmal', () => {
    expect(readable(file({ status: 'status: released', release_date: 'release_date: "bald"' })).problems).toEqual([
      { field: 'release_date', problem: 'invalid' }
    ])
  })
})

describe('readRelease: Status', () => {
  it.each([
    ['planned', true],
    ['in-progress', true],
    ['released', false],
    ['cancelled', false]
  ] as const)('liest %s; offen: %s', (status, open) => {
    const { release, problems } = readable(file({ status: `status: "${status}"` }))
    expect(release.status).toBe(status)
    expect(isOpenRelease(release)).toBe(open)
    expect(problems).toEqual([])
  })

  it('ohne Status gilt „geplant“, ohne Problem', () => {
    const { release, problems } = readable(file({ status: undefined }))
    expect(release.status).toBe('planned')
    expect(problems).toEqual([])
  })
})

describe('readRelease: Einträge', () => {
  it('nennt ungültige Einträge des Umfangs mit ihrer Stelle und behält die übrigen', () => {
    const entries = [
      '- epic: "farm"',
      '- release: "0.1.0"',
      '- epic: "farm"\n    feature: "updates"',
      '- ticket: "updates"',
      '- ticket: "updates/7"',
      '- feature: "a/b"',
      '- "updates"',
      '- ticket: "updates/07"'
    ]
    const { release, problems } = readable(file({ scope: `scope:\n  ${entries.join('\n  ')}` }))
    expect(release.scope).toEqual([
      { kind: 'epic', id: 'farm' },
      { kind: 'ticket', id: 'updates/07' }
    ])
    expect(problems).toEqual([1, 2, 3, 4, 5, 6].map((entry) => ({ field: 'scope', problem: 'invalid-entry', entry })))
  })

  it.each([
    ['shipped', 'shipped'],
    ['follow_ups', 'followUps']
  ] as const)('nennt ungültige Kennungen in %s und behält die übrigen', (field, key) => {
    const { release, problems } = readable(file({ [field]: `${field}: ["updates/04", "updates", 7, "sessions/128"]` }))
    expect(release[key]).toEqual(['updates/04', 'sessions/128'])
    expect(problems).toEqual([1, 2].map((entry) => ({ field, problem: 'invalid-entry', entry })))
  })

  it('nennt ungültige Freigabekriterien und behält die übrigen', () => {
    const entries = [
      '- { title: "Mit Ticket", ticket: "release/02" }',
      '- { title: "Beides", ticket: "release/02", done: true }',
      '- { ticket: "release/02" }',
      '- { title: "Falsche Kennung", ticket: "release" }',
      '- { title: "Kein Wahrheitswert", done: "ja" }',
      '- { title: "Offen", done: false }'
    ]
    const { release, problems } = readable(file({ criteria: `criteria:\n  ${entries.join('\n  ')}` }))
    expect(release.criteria).toEqual([
      { title: 'Mit Ticket', ticket: 'release/02' },
      { title: 'Offen', done: false }
    ])
    expect(problems).toEqual([1, 2, 3, 4].map((entry) => ({ field: 'criteria', problem: 'invalid-entry', entry })))
  })

  it('ein Kriterium nur mit Titel ist offen; unbekannte Schlüssel darin bleiben unbeachtet (Festlegung 10)', () => {
    const { release, problems } = readable(file({ criteria: 'criteria:\n  - title: "Nur Titel"\n    note: "x"' }))
    expect(release.criteria).toEqual([{ title: 'Nur Titel', done: false }])
    expect(problems).toEqual([])
  })
})

describe('readRelease: ungültige Dateien', () => {
  const head = (yaml: string): string => `---\n${yaml}\n---\n`

  it.each([
    ['unreadable', undefined],
    ['unreadable', head(`${VALID.version}\nname: "${'x'.repeat(MAX_RELEASE_HEAD)}"`)],
    ['no-frontmatter', '# 0.2.0-beta.1\n'],
    ['no-frontmatter', ''],
    ['invalid-yaml', head('version: "0.2.0')],
    ['invalid-yaml', head(`${VALID.version}\n${VALID.version}`)],
    ['invalid-yaml', head('- eine Liste')],
    ['invalid-yaml', head(`${VALID.version}\nname: &a "x"\nstatus: *a`)],
    ['newer-schema', head(`schema_version: 2\n${VALID.version}`)],
    ['newer-schema', head('schema_version: 2\nversion: "neu"')],
    ['invalid-version', head('name: "ohne Version"')],
    ['invalid-version', head('# nur ein Kommentar')],
    ['invalid-version', head('version: 0.2')],
    ['invalid-version', head('version: "v0.2.0-beta.1"')],
    ['version-mismatch', head('version: "0.2.0"')]
  ])('%s', (reason, text) => {
    expect(readRelease(FILE, text)).toEqual({ state: 'invalid', reason })
  })
})

describe('isReleaseVersion', () => {
  it.each(['0.1.0', '1.20.300', '0.2.0-beta.1', '1.0.0-0.3.7', '1.0.0-x-y.z', '1.0.0-0a'])('%s gilt', (version) => {
    expect(isReleaseVersion(version)).toBe(true)
  })

  it.each([
    'v0.1.0',
    '0.1',
    '0.1.0.0',
    '01.0.0',
    '0.1.0-',
    '0.1.0-beta..1',
    '0.1.0-beta.01',
    '0.1.0+build.5',
    '0.1.0-beta+5',
    ' 0.1.0',
    '0.1.0\n',
    `0.1.0-${'a'.repeat(200)}`,
    ''
  ])('%j gilt nicht', (version) => {
    expect(isReleaseVersion(version)).toBe(false)
  })
})
