import { describe, expect, it } from 'vitest'
import {
  checkSkill,
  MAX_BODY_LINES,
  REFERENCE_CHARS,
  verifySkill,
  workflowSkill,
  type SkillSource,
  type WorkflowSkill
} from '@src/shared/workflows/skill'
import { skillCases } from './fixture.testutil'

const box = { x: 0, y: 0, width: 100, height: 60 }
const fixture = (name: string) => skillCases.find(([n]) => n === name)?.[1] as Record<string, unknown>

function build(source: Partial<SkillSource> & { definition: unknown }): WorkflowSkill {
  const skill = workflowSkill({ language: 'de', target: 'agents', ...source })
  if ('reason' in skill) throw new Error(skill.reason)
  return skill
}
const text = (skill: WorkflowSkill, path = 'SKILL.md') => skill.files.find((f) => f.path === path)?.text ?? ''

function prompts(texts: string[]) {
  const nodes = texts.map((prompt, i) => ({
    ...box,
    id: 'p' + i,
    kind: 'prompt',
    name: 'Schritt ' + i,
    settings: { completion: 'confirmation', prompt }
  }))
  const ids = ['s', ...nodes.map((n) => n.id), 'e']
  return {
    id: 'wf-p',
    name: 'Viele Schritte',
    version: '1',
    lanes: [],
    nodes: [{ ...box, id: 's', kind: 'start' }, ...nodes, { ...box, id: 'e', kind: 'end' }],
    flows: ids.slice(1).map((id, i) => ({ id: 'f' + i, sourceId: ids[i] ?? '', targetId: id }))
  }
}

describe('workflowSkill: nur veröffentlichte Fassungen', () => {
  it('lehnt einen Entwurf mit draft ab', () => {
    const { version: _, ...draft } = fixture('sequenz')
    expect(workflowSkill({ definition: draft, language: 'de', target: 'claude' })).toEqual({ reason: 'draft' })
  })

  it.each([null, 'text', { ...prompts([]), nodes: 'x' }, { ...prompts([]), settings: { rights: 'root' } }])(
    'lehnt Ungültiges mit invalid ab',
    (definition) => {
      expect(workflowSkill({ definition, language: 'de', target: 'claude' })).toEqual({ reason: 'invalid' })
    }
  )
})

describe('Name', () => {
  it('leitet ihn aus dem Workflow-Namen ab', () => {
    expect(build({ definition: fixture('sequenz') }).name).toBe('aenderung-pruefen')
  })

  it('ein gemerkter Name für dieselbe ID hat Vorrang, ein ungültiger nicht', () => {
    expect(build({ definition: fixture('sequenz'), name: 'alter-name' }).name).toBe('alter-name')
    expect(text(build({ definition: fixture('sequenz'), name: 'alter-name' }))).toContain('name: "alter-name"')
    expect(build({ definition: fixture('sequenz'), name: 'Alter_Name' }).name).toBe('aenderung-pruefen')
  })
})

describe('Ziele', () => {
  it('ein Workflow mit Wirkung bekommt nur in claude disable-model-invocation; sonst ist alles gleich', () => {
    const claude = build({ definition: fixture('dienste'), target: 'claude' })
    const agents = build({ definition: fixture('dienste'), target: 'agents' })
    expect(text(claude)).toContain('\ndisable-model-invocation: true\n')
    expect(text(agents)).not.toContain('disable-model-invocation')
    expect(text(claude).replace('disable-model-invocation: true\n', '')).toBe(text(agents))
    expect(claude.files.slice(1)).toEqual(agents.files.slice(1))
  })

  it.each(['sequenz', 'rueckfrage', 'parallel'])('%s ohne Wirkung ergibt in beiden Zielen dieselben Bytes', (name) => {
    expect(build({ definition: fixture(name), target: 'claude' })).toEqual(build({ definition: fixture(name) }))
  })

  it.each(['teilablauf', 'projekt-aufsetzen'])('%s mit Aufruf oder Befehl gilt als Workflow mit Wirkung', (name) => {
    expect(text(build({ definition: fixture(name), target: 'claude' }))).toContain('disable-model-invocation: true')
  })

  it('Platzhalterbefehle der Vorlage (S23) sind Hinweise, die das Schreiben nicht sperren', () => {
    const skill = build({ definition: fixture('projekt-aufsetzen') })
    const check = checkSkill({ files: skill.files, target: 'agents', folder: skill.name, notes: skill.notes })
    expect(check.hints.filter((hint) => hint.reason === 'placeholder-command')).toEqual([
      { reason: 'placeholder-command', elementId: 'task-0', command: '<Installationsbefehl>' },
      { reason: 'placeholder-command', elementId: 'task-1', command: '<Prüfbefehl>' },
      { reason: 'placeholder-command', elementId: 'task-2', command: '<Build-Befehl>' },
      { reason: 'placeholder-command', elementId: 'task-3', command: '<Testbefehl>' }
    ])
    expect(check.writable).toBe(true)
    const replaced = structuredClone(fixture('projekt-aufsetzen')) as {
      nodes: { settings?: Record<string, unknown> }[]
    }
    for (const node of replaced.nodes)
      if (node.settings?.['action']) node.settings['action'] = { kind: 'command', target: 'npm ci' }
    expect(build({ definition: replaced }).notes.some((note) => note.kind === 'placeholder')).toBe(false)
  })

  it('dieselbe Fassung ergibt Byte für Byte dieselbe Ausgabe, und der Fingerabdruck passt', () => {
    for (const [, definition] of skillCases) {
      const first = build({ definition, target: 'claude' })
      expect(build({ definition, target: 'claude' })).toEqual(first)
      expect(verifySkill(first.files)).toBe(true)
    }
  })
})

describe('Inhalt', () => {
  it('SKILL.md beginnt mit Zweck, Eingaben und Schritten', () => {
    const headings = text(build({ definition: fixture('sequenz') }))
      .split('\n')
      .filter((line) => line.startsWith('## '))
    expect(headings.slice(0, 2)).toEqual(['## Eingaben', '## Schritte'])
  })

  it('Gerüst in beiden Sprachen, Prompts wie geschrieben', () => {
    const de = text(build({ definition: fixture('sequenz') }))
    const en = text(build({ definition: fixture('sequenz'), language: 'en' }))
    expect(de).toContain('## Schritte')
    expect(en).toContain('## Steps')
    for (const output of [de, en])
      expect(output).toContain('> Lies das Ticket {{start.ticket}} und schreib einen Plan.')
  })

  it('nennt Geheimnisse und HTTP-Ziele nur beim Namen', () => {
    const output = build({ definition: fixture('dienste') })
      .files.map((f) => f.text)
      .join('\n')
    for (const value of ['hooks.example.com', 'api.github.com', 'acme', '"status"', 'Automatisch.'])
      expect(output).not.toContain(value)
    expect(output).toContain('`NPM_TOKEN`')
    expect(output).toContain('„Status melden“')
  })

  it('model und effort fallen weg und ergeben einen Hinweis', () => {
    const skill = build({ definition: fixture('sequenz') })
    expect(text(skill)).not.toMatch(/opus|sonnet|high/)
    expect(skill.notes).toEqual(
      expect.arrayContaining([
        { kind: 'dropped', elementId: 'plan', setting: 'model' },
        { kind: 'dropped', elementId: 'plan', setting: 'effort' },
        { kind: 'dropped', elementId: 'wf-sequenz', setting: 'model' },
        { kind: 'skill', elementId: 'plan', skill: 'tdd' },
        { kind: 'file', elementId: 'plan', path: 'docs/architecture.md' }
      ])
    )
  })

  it('ein Fluss zurück ergibt „Grenze setzen“ und einen Hinweis', () => {
    const skill = build({ definition: fixture('rueckfrage') })
    expect(text(skill)).toContain('Geh zurück zu Schritt 1. Grenze setzen:')
    expect(skill.notes).toContainEqual({ kind: 'loop', flowId: 'f4' })
  })

  it('ein Aufruf verweist auf den Skill des aufgerufenen Workflows, auch wenn er unbekannt ist', () => {
    const skill = build({
      definition: fixture('teilablauf'),
      calledSkill: (id) => (id === 'wf-doku' ? 'doku' : undefined)
    })
    expect(text(skill)).toContain('Nutze den Skill `doku` (`.agents/skills/doku/SKILL.md`).')
    expect(skill.notes).toEqual(
      expect.arrayContaining([
        { kind: 'call', elementId: 'doku', workflowId: 'wf-doku', skill: 'doku', resolved: true },
        { kind: 'call', elementId: 'weiter', workflowId: 'wf-unbekannt', skill: 'wf-unbekannt', resolved: false }
      ])
    )
  })

  it('die Beschreibung ist nie leer und höchstens 1024 Zeichen lang, mit „Verwenden, wenn“', () => {
    const long = { ...prompts(['x']), settings: { description: 'Sehr lang. '.repeat(300) } }
    const description = /^description: (".*")$/m.exec(text(build({ definition: long })))?.[1] ?? '""'
    const value = JSON.parse(description) as string
    expect(value.length).toBeLessThanOrEqual(1024)
    expect(value).toMatch(/… Verwenden, wenn der Nutzer den Workflow „Viele Schritte“ starten will\.$/)
    expect(JSON.parse(/^description: (".*")$/m.exec(text(build({ definition: prompts(['x']) })))?.[1] ?? '""')).toBe(
      'Führt den Workflow „Viele Schritte“ aus. Verwenden, wenn der Nutzer den Workflow „Viele Schritte“ starten will.'
    )
  })
  it('ein Startauslöser auf ein Ereignis des Katalogs nennt das Ereignis im „Verwenden, wenn“ (architecture/129)', () => {
    const base = prompts(['x'])
    const trigger = { kind: 'event', event: 'git.head-moved' }
    const definition = {
      ...base,
      nodes: base.nodes.map((n) => (n.kind === 'start' ? { ...n, settings: { trigger } } : n))
    }
    const value = JSON.parse(/^description: (".*")$/m.exec(text(build({ definition })))?.[1] ?? '""') as string
    expect(value).toBe(
      'Führt den Workflow „Viele Schritte“ aus. Verwenden, wenn das Ereignis git.head-moved eintritt oder der Nutzer den Workflow „Viele Schritte“ starten will.'
    )
  })
})

describe('Referenzen', () => {
  it('ein Prompt unter der Grenze bleibt in SKILL.md, einer darüber wandert eine Ebene tief', () => {
    const short = 'a'.repeat(REFERENCE_CHARS - 1)
    const long = 'b'.repeat(REFERENCE_CHARS)
    const skill = build({ definition: prompts([short, long]) })
    expect(skill.files.map((f) => f.path)).toEqual(['SKILL.md', 'references/schritt-1.md'])
    expect(text(skill)).toContain('> ' + short)
    expect(text(skill)).not.toContain(long)
    expect(text(skill)).toContain('[references/schritt-1.md](references/schritt-1.md)')
    expect(text(skill, 'references/schritt-1.md')).toBe('# Schritt 1\n\n> ' + long + '\n')
  })

  it('wird SKILL.md zu lang, wandern weitere Prompts, die längsten zuerst', () => {
    const texts = Array.from({ length: 40 }, (_, i) => Array.from({ length: 12 + (i % 3) }, () => 'Zeile').join('\n'))
    const skill = build({ definition: prompts(texts) })
    const body = text(skill).split('\n---\n')[1] ?? ''
    expect(body.split('\n').length).toBeLessThanOrEqual(MAX_BODY_LINES)
    expect(skill.files.length).toBeGreaterThan(1)
    expect(skill.files.every((f) => f.path === 'SKILL.md' || /^references\/[a-z0-9-]+\.md$/.test(f.path))).toBe(true)
  })

  it('gleiche Namen ergeben verschiedene Referenzdateien', () => {
    const base = prompts(['c'.repeat(REFERENCE_CHARS), 'd'.repeat(REFERENCE_CHARS)])
    const definition = { ...base, nodes: base.nodes.map((node) => ({ ...node, name: 'Gleich' })) }
    expect(build({ definition }).files.map((f) => f.path)).toEqual([
      'SKILL.md',
      'references/gleich-2.md',
      'references/gleich.md'
    ])
  })
})

/** Entwurf, Prüfung, Entscheidung: freigegeben zu „publish“, sonst zu „rework“, das nach `rework` weiterführt. */
function graph(...extra: [string, string][]) {
  const task = (id: string, kind = 'prompt') => ({
    ...box,
    id,
    kind,
    name: id,
    settings: { completion: kind === 'human' ? 'confirmation' : 'result', prompt: id }
  })
  const flows: [string, string, string?][] = [
    ['s', 'draft'],
    ['draft', 'check'],
    ['x', 'publish', 'check.ok == true'],
    ['x', 'rework'],
    ['publish', 'e'],
    ...extra
  ]
  return {
    id: 'wf-g',
    name: 'Überarbeiten',
    version: '1',
    lanes: [],
    nodes: [
      { ...box, id: 's', kind: 'start' },
      task('draft'),
      task('check', 'human'),
      { ...box, id: 'x', kind: 'exclusive' },
      task('publish'),
      task('rework'),
      { ...box, id: 'e', kind: 'end' }
    ],
    flows: flows.map(([sourceId, targetId, condition], i) => ({
      id: 'f' + i,
      sourceId,
      targetId,
      ...(condition ? { condition } : {})
    }))
  }
}

/** Die Zeilen der Checkliste „Fertig, wenn“. */
const doneLines = (skill: WorkflowSkill) =>
  (/## Fertig, wenn\n\n([\s\S]*?)(?:\n\n## |\n?$)/.exec(text(skill))?.[1] ?? '').split('\n').filter(Boolean)

describe('Fertig, wenn', () => {
  it('Zweige einer Entscheidung sind nur Pflicht, falls sie ausgeführt werden', () => {
    expect(doneLines(build({ definition: fixture('entscheidung') }))).toEqual([
      '- [ ] Schritt 2, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt',
      '- [ ] Schritt 3, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt',
      '- [ ] Schritt 4, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt'
    ])
  })

  it('nennt geprüfte Bedingungen mit ihrer Frist (workflows/73)', () => {
    const conditions = [
      { kind: 'checks-passed' },
      { kind: 'draft', draft: false },
      { kind: 'label', label: 'done' },
      { kind: 'review', verdict: 'approved' },
      { kind: 'opened', branch: 'pflege/a' }
    ]
    const definition = prompts(['Prüfe'])
    const completion = { kind: 'facts', pull: '{{start.pr}}', minutes: 60, conditions }
    const nodes = definition.nodes.map((node) =>
      'settings' in node ? { ...node, settings: { ...node.settings, completion } } : node
    )
    expect(doneLines(build({ definition: { ...definition, nodes } }))).toEqual([
      '- [ ] Schritt 1: die CI des Pull Requests `{{start.pr}}` ist auf seinem aktuellen Commit grün, der Pull Request ' +
        '`{{start.pr}}` ist kein Entwurf, der Pull Request `{{start.pr}}` hat das Label `done`, ein Review genehmigt ' +
        'den aktuellen Commit des Pull Requests `{{start.pr}}` und ein neuer Pull Request vom Branch `pflege/a` ist ' +
        'angelegt (Frist: 60 Minuten)'
    ])
  })

  it('ein Schritt nur auf dem Fehlerpfad steht nicht in der Checkliste', () => {
    const lines = doneLines(build({ definition: fixture('dienste') }))
    expect(lines.some((line) => line.includes('Schritt 12'))).toBe(false)
    expect(lines.filter((line) => line.includes('falls ausgeführt'))).toEqual([])
    expect(lines).toHaveLength(11)
  })

  it('parallele Zweige und ein Fluss zurück bleiben Pflicht', () => {
    for (const name of ['parallel', 'rueckfrage', 'teilablauf'])
      expect(doneLines(build({ definition: fixture(name) })).filter((line) => line.includes('falls'))).toEqual([])
  })

  it('eine Überarbeitung über eine eigene Aufgabe ist ein Zweig, der Schritt danach bleibt Pflicht', () => {
    const lines = doneLines(build({ definition: graph(['check', 'x'], ['rework', 'check']) }))
    expect(lines).toEqual([
      '- [ ] Schritt 1: das Ergebnis liegt vor',
      '- [ ] Schritt 2: der Nutzer hat das Ergebnis bestätigt',
      '- [ ] Schritt 4: das Ergebnis liegt vor',
      '- [ ] Schritt 5, falls ausgeführt: das Ergebnis liegt vor'
    ])
  })

  it('nach dem Zusammenführen der Zweige ist der gemeinsame Schritt wieder Pflicht', () => {
    const lines = doneLines(build({ definition: graph(['check', 'x'], ['rework', 'publish']) }))
    expect(lines).toContain('- [ ] Schritt 4, falls ausgeführt: das Ergebnis liegt vor')
    expect(lines).toContain('- [ ] Schritt 5: das Ergebnis liegt vor')
  })

  it('Englisch: „if run“', () => {
    const skill = build({ definition: fixture('entscheidung'), language: 'en' })
    expect(text(skill)).toContain('- [ ] Step 2, if run: the user has confirmed the result')
  })
})
