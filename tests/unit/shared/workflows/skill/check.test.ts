import { describe, expect, it } from 'vitest'
import {
  assembleSkill,
  checkSkill,
  MAX_SKILL_LINES,
  type SkillCheck,
  type SkillCheckInput,
  type SkillError,
  type SkillFile,
  type SkillHint,
  type SkillLookup,
  type SkillNote,
  type SkillParts
} from '@src/shared/workflows/skill'

const parts = (change: Partial<SkillParts> = {}): SkillParts => ({
  name: 'beispiel',
  description: 'Tut etwas. Verwenden, wenn der Nutzer etwas will.',
  metadata: { 'minimap-workflow': 'wf', 'minimap-version': '1' },
  disableModelInvocation: false,
  body: '# Beispiel\n\nText\n',
  references: [],
  ...change
})

const input = (files: SkillFile[], change: Partial<SkillCheckInput> = {}): SkillCheckInput => ({
  files,
  target: 'agents',
  folder: 'beispiel',
  ...change
})

/** Ersetzt die Frontmatter einer `SKILL.md` durch die gegebenen Zeilen. */
const withHead = (head: string[], body = '# Beispiel\n'): SkillFile[] => [
  { path: 'SKILL.md', text: ['---', ...head, '---', '', body].join('\n') }
]

const reasons = (check: SkillCheck): SkillError['reason'][] => check.errors.map((error) => error.reason)

describe('checkSkill: Formfehler', () => {
  it('ein erzeugter Skill hat keinen Fehler und darf geschrieben werden', () => {
    const check = checkSkill(input(assembleSkill(parts())))
    expect(check).toEqual({ errors: [], hints: [], writable: true })
  })

  it('ohne SKILL.md: skill-file-missing', () => {
    const check = checkSkill(input([{ path: 'references/a.md', text: '# A\n' }]))
    expect(reasons(check)).toEqual(['skill-file-missing'])
    expect(check.writable).toBe(false)
  })

  it.each([
    ['ohne Frontmatter', '# Beispiel\n'],
    ['ohne schließende Linie', '---\nname: "beispiel"\n'],
    ['mit unlesbarem Wert', '---\nname: "beispiel\ndescription: "x"\n---\n'],
    ['mit doppeltem Schlüssel', '---\nname: "beispiel"\nname: "beispiel"\ndescription: "x"\n---\n'],
    ['mit Block-Wert', '---\nname: beispiel\ndescription: |\n  mehrzeilig\n---\n'],
    ['mit metadata als Text', '---\nname: "beispiel"\ndescription: "x"\nmetadata: "a"\n---\n']
  ])('Frontmatter %s: frontmatter-invalid', (_, text) => {
    expect(reasons(checkSkill(input([{ path: 'SKILL.md', text }])))).toEqual(['frontmatter-invalid'])
  })

  it.each(['Beispiel', 'bei--spiel', '-beispiel', 'beispiel-', 'bei_spiel', 'a'.repeat(65), ''])(
    'Name %j: name-invalid',
    (name) => {
      const check = checkSkill(input(assembleSkill(parts({ name })), { folder: name }))
      expect(reasons(check)).toEqual(['name-invalid'])
    }
  )

  it('ohne name: name-invalid', () => {
    expect(reasons(checkSkill(input(withHead(['description: "x"']))))).toEqual(['name-invalid'])
  })

  it('Name ungleich dem Ordner: name-not-folder', () => {
    const check = checkSkill(input(assembleSkill(parts()), { folder: 'anderer-name' }))
    expect(check.errors).toEqual([{ reason: 'name-not-folder', name: 'beispiel', folder: 'anderer-name' }])
  })

  it.each([
    ['leer', ''],
    ['nur Leerzeichen', '   ']
  ])('description %s: description-empty', (_, description) => {
    expect(reasons(checkSkill(input(assembleSkill(parts({ description })))))).toEqual(['description-empty'])
  })

  it('ohne description: description-empty', () => {
    expect(reasons(checkSkill(input(withHead(['name: "beispiel"']))))).toEqual(['description-empty'])
  })

  it('description mit 1024 Zeichen besteht, mit 1025 nicht (gezählt nach Zeichen)', () => {
    const ok = checkSkill(input(assembleSkill(parts({ description: 'ä'.repeat(1023) + '😀' }))))
    expect(ok.errors).toEqual([])
    const long = checkSkill(input(assembleSkill(parts({ description: 'a'.repeat(1025) }))))
    expect(long.errors).toEqual([{ reason: 'description-too-long', length: 1025 }])
  })

  it('liest Werte ohne Anführungszeichen und in einfachen Anführungszeichen', () => {
    const files = withHead(['name: beispiel', "description: 'Tut''s'", 'metadata:', '  autor: x'])
    expect(checkSkill(input(files)).errors).toEqual([])
  })

  it('ein fremder Schlüssel: key-not-allowed', () => {
    const files = withHead(['name: "beispiel"', 'description: "x"', 'allowed-tools: "Bash"'])
    expect(checkSkill(input(files)).errors).toEqual([{ reason: 'key-not-allowed', key: 'allowed-tools' }])
  })

  it('disable-model-invocation ist nur im Ziel claude erlaubt', () => {
    const files = assembleSkill(parts({ disableModelInvocation: true }))
    expect(checkSkill(input(files, { target: 'claude' })).errors).toEqual([])
    expect(checkSkill(input(files, { target: 'agents' })).errors).toEqual([
      { reason: 'key-not-allowed', key: 'disable-model-invocation' }
    ])
  })

  it('SKILL.md mit 500 Zeilen besteht, mit 501: too-many-lines', () => {
    const head = (assembleSkill(parts({ body: '' }))[0]?.text.split('\n').length ?? 1) - 1
    const body = (lines: number) => 'x\n'.repeat(lines - head)
    const ok = assembleSkill(parts({ body: body(MAX_SKILL_LINES) }))
    expect(ok[0]?.text.replace(/\n$/, '').split('\n')).toHaveLength(500)
    expect(checkSkill(input(ok)).errors).toEqual([])
    const long = assembleSkill(parts({ body: body(MAX_SKILL_LINES + 1) }))
    expect(checkSkill(input(long)).errors).toEqual([{ reason: 'too-many-lines', lines: 501 }])
  })

  it('zählt CRLF wie LF', () => {
    const files = assembleSkill(parts()).map((file) => ({ ...file, text: file.text.replace(/\n/g, '\r\n') }))
    expect(checkSkill(input(files)).errors).toEqual([])
  })

  it('eine Datei tiefer als eine Ebene: reference-too-deep', () => {
    const files = assembleSkill(parts({ references: [{ path: 'references/a/b.md', text: '# B\n' }] }))
    expect(checkSkill(input(files)).errors).toEqual([{ reason: 'reference-too-deep', path: 'references/a/b.md' }])
  })

  it('ein Link in SKILL.md tiefer als eine Ebene: reference-too-deep', () => {
    const files = assembleSkill(parts({ body: '# B\n\nLies [b](./references/a/b.md#teil).\n' }))
    expect(checkSkill(input(files)).errors).toEqual([{ reason: 'reference-too-deep', path: 'references/a/b.md' }])
  })

  it('Links eine Ebene tief, nach außen, auf Anker und Adressen sind erlaubt', () => {
    const body = [
      '# B',
      '[a](references/a.md) [x](#schritte) [w](https://example.com/a/b/c) [p](../../../AGENTS.md)',
      '[m](mailto:a@b.c) ![bild](assets/bild.png "Titel") [a](<references/a b.md>)'
    ].join('\n')
    const files = assembleSkill(parts({ body, references: [{ path: 'references/a.md', text: '# A\n' }] }))
    expect(checkSkill(input(files)).errors).toEqual([])
  })

  it('Links im Zitat, Code und Codeblock gelten nicht als Verweis (Text des Nutzers)', () => {
    const body = [
      '# B',
      '> Lies [x](docs/a/b/c.md) und `[y](docs/a/b.md)`',
      '`[z](docs/a/b.md)`',
      '```',
      '[c](docs/a/b.md)',
      '```'
    ].join('\n')
    expect(checkSkill(input(assembleSkill(parts({ body })))).errors).toEqual([])
  })

  it('Links in der Frontmatter und maskierte Klammern gelten nicht als Verweis', () => {
    const files = assembleSkill(
      parts({ description: 'Prüft [Doku](docs/a/b/c.md).', body: '# \\[x\\](docs/a/b/c.md)\n' })
    )
    expect(checkSkill(input(files)).errors).toEqual([])
  })

  it('meldet mehrere Fehler zugleich', () => {
    const files = withHead(['name: "beispiel"', 'description: ""', 'hooks: "x"'])
    expect(reasons(checkSkill(input(files, { folder: 'anders' })))).toEqual([
      'name-not-folder',
      'description-empty',
      'key-not-allowed'
    ])
  })
})

describe('checkSkill: Hinweise sperren nicht', () => {
  const notes: SkillNote[] = [
    { kind: 'dropped', elementId: 'wf', setting: 'model' },
    { kind: 'dropped', elementId: 'a', setting: 'effort' },
    { kind: 'loop', flowId: 'f1' },
    { kind: 'call', elementId: 'c1', workflowId: 'wf-x', skill: 'wf-x', resolved: false },
    { kind: 'call', elementId: 'c2', workflowId: 'wf-y', skill: 'doku', resolved: true },
    { kind: 'call', elementId: 'c3', workflowId: 'wf-z', skill: 'da', resolved: true },
    { kind: 'skill', elementId: 's1', skill: 'fehlt' },
    { kind: 'skill', elementId: 's2', skill: 'da' },
    { kind: 'file', elementId: 'd1', path: 'docs/fehlt.md' },
    { kind: 'file', elementId: 'd2', path: 'AGENTS.md' }
  ]
  const lookup: SkillLookup = {
    fileExists: (path: string) => path === 'AGENTS.md',
    skillExists: (name: string) => name === 'da'
  }

  it('macht Hinweise aus den Notizen und der Nachschau, Schreiben bleibt erlaubt', () => {
    const check = checkSkill(input(assembleSkill(parts()), { notes, lookup }))
    expect(check.errors).toEqual([])
    expect(check.writable).toBe(true)
    const expected: SkillHint[] = [
      { reason: 'setting-dropped', elementId: 'wf', setting: 'model' },
      { reason: 'setting-dropped', elementId: 'a', setting: 'effort' },
      { reason: 'loop-without-limit', flowId: 'f1' },
      { reason: 'skill-missing', elementId: 'c1', skill: 'wf-x', workflowId: 'wf-x' },
      { reason: 'skill-missing', elementId: 'c2', skill: 'doku', workflowId: 'wf-y' },
      { reason: 'skill-missing', elementId: 's1', skill: 'fehlt' },
      { reason: 'file-missing', elementId: 'd1', path: 'docs/fehlt.md' }
    ]
    expect(check.hints).toEqual(expected)
  })

  it('ohne Nachschau nur, was die Notizen selbst sagen', () => {
    const check = checkSkill(input(assembleSkill(parts()), { notes }))
    expect(check.hints.map((hint) => hint.reason)).toEqual([
      'setting-dropped',
      'setting-dropped',
      'loop-without-limit',
      'skill-missing'
    ])
  })

  it('mit Formfehler und Hinweisen sperrt nur der Fehler', () => {
    const check = checkSkill(input(assembleSkill(parts()), { notes, lookup, folder: 'anders' }))
    expect(check.writable).toBe(false)
    expect(check.hints).toHaveLength(7)
  })
})
