// Ticket 59 (E12, Q90): eigene Komponenten über den echten MCP-Prozess, das Gateway und die Schicht vor dem Katalog.
// Beispieldefinition aus der Fixture (dieselbe wie `quick.mjs define`), Negativfälle wie in `component-check.mjs`;
// der Speicher sind App-Daten im Speicher, das Repository bleibt unberührt.
import release from '@fixtures/agent-driven-interactions/components/release-check.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createCatalog,
  createComponentLibrary,
  createComponents,
  createDocs,
  createStoredController,
  type StoredController
} from '@src/main/interaction-mcp'
import type { AppFile } from '@src/main/ports/app-data'
import { DEFINITION_ERRORS } from '@src/shared/interactions/docs/definitions'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { memoryAppData } from '../../../fakes/app-data'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionB, startHarness, type Harness } from './harness'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const FILE: AppFile = 'interaction-components.json'
let controller: StoredController
let harness: Harness
let files: Map<AppFile, unknown>

const definition = release.definition
const fields = release.definition.fields

beforeEach(async () => {
  let ids = 0
  controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom(`i${++ids}`)!, newEventId: () => eventIdFrom(`e${ids}`)! },
    memoryInteractionStore(() => T0).store
  )
  const memory = memoryAppData()
  files = memory.files
  const library = createComponentLibrary({
    stored: interactionProfileOf(memory.appData).components,
    sameEnvironment: (a, b) => a === b
  })
  // Wie in der App: Doku vor den Komponenten vor dem Katalog.
  const components = createComponents({ controller: createCatalog({ controller }), library })
  harness = await startHarness(createDocs({ controller: components }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const stored = () => structuredClone(files.get(FILE))

describe('define_component (Ticket 59)', () => {
  it('prüft die Beispieldefinition, ohne einen Eintrag zu hinterlassen', async () => {
    const agent = await harness.agent()
    const checked = await agent.call('define_component', { ...release, action: 'validate' })
    expect(checked).toMatchObject({
      isError: false,
      structured: { componentId: 'release.check', version: 1, state: 'valid' }
    })
    expect(files.has(FILE)).toBe(false)
    const listed = await agent.call('list_templates', { kind: 'component' })
    expect(listed.structured).toEqual({ components: [] })
  })

  it('speichert sie und wiederholt mit gleicher Version idempotent, auch in anderer Schlüsselfolge', async () => {
    const agent = await harness.agent()
    const saved = await agent.call('define_component', release)
    expect(saved.structured).toEqual({ componentId: 'release.check', version: 1, state: 'saved' })
    const before = stored()
    const again = await agent.call('define_component', release)
    expect(again.structured).toEqual(saved.structured)
    const reordered = { fields: definition.fields, title: definition.title, version: 1, id: definition.id }
    const other = await agent.call('define_component', {
      ...release,
      requestKey: 'release-check-2',
      definition: reordered
    })
    expect(other.structured).toMatchObject({ state: 'saved' })
    // `optional: false` heißt dasselbe wie kein `optional`.
    const explicit = { ...definition, fields: [{ ...fields[0], optional: false }, fields[1], fields[2]] }
    expect((await agent.call('define_component', { ...release, definition: explicit })).structured).toMatchObject({
      state: 'saved'
    })
    expect(stored()).toEqual(before)
  })

  it('liefert conflict für geänderte Inhalte unter derselben Version, auch schon bei validate', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const before = stored()
    const changed = { ...definition, title: 'Überschreiben' }
    for (const action of ['save', 'validate'])
      expect(
        await agent.call('define_component', { ...release, requestKey: 'release-check-9', action, definition: changed })
      ).toMatchObject({
        isError: true,
        structured: { reason: 'conflict', path: '/definition/version', docs: 'definitions' }
      })
    // Derselbe Schlüssel für eine andere Version ist ebenfalls ein Widerspruch.
    const next = { ...changed, version: 2 }
    expect((await agent.call('define_component', { ...release, definition: next })).structured).toEqual({
      reason: 'conflict',
      path: '/requestKey'
    })
    expect(stored()).toEqual(before)
    // Der Schlüssel gilt je Session: Eine andere Session darf ihn für eine andere Komponente verwenden.
    const other = await harness.agent(sessionB, 'run-2')
    const elsewhere = { ...definition, id: 'release.other' }
    expect((await other.call('define_component', { ...release, definition: elsewhere })).structured).toEqual({
      componentId: 'release.other',
      version: 1,
      state: 'saved'
    })
    const second = await agent.call('define_component', { ...release, requestKey: 'release-check-2', definition: next })
    expect(second.structured).toEqual({ componentId: 'release.check', version: 2, state: 'saved' })
  })

  const many = {
    id: 'topics',
    kind: 'many',
    label: 'Themen',
    options: [
      { id: 'one', label: 'Eins' },
      { id: 'two', label: 'Zwei' }
    ]
  }
  const notes = { id: 'notes', kind: 'notes', label: 'Anmerkung', optional: true }
  const long = 'x'.repeat(121)
  const REFUSALS: [string, unknown, string, string][] = [
    ['ein geerbter Name als ID', { ...definition, id: 'constructor' }, '/definition/id', 'invalid_value'],
    ['prototype als ID', { ...definition, id: 'prototype' }, '/definition/id', 'invalid_value'],
    [
      'prototype als Feld-ID',
      { ...definition, fields: [{ ...notes, id: 'prototype' }] },
      '/definition/fields/0/id',
      'invalid_value'
    ],
    [
      'eine Options-ID mit Großbuchstaben',
      {
        ...definition,
        fields: [{ ...many, options: [many.options[0], { id: 'tostring', label: 'x' }, { id: 'valueOf', label: 'y' }] }]
      },
      '/definition/fields/0/options/2/id',
      'pattern'
    ],
    [
      'constructor als Options-ID',
      { ...definition, fields: [{ ...many, options: [many.options[0], { id: 'constructor', label: 'x' }] }] },
      '/definition/fields/0/options/1/id',
      'invalid_value'
    ],
    ['eine ID mit Großbuchstaben', { ...definition, id: 'Release' }, '/definition/id', 'pattern'],
    ['eine zu lange ID', { ...definition, id: `r${'e'.repeat(48)}` }, '/definition/id', 'pattern'],
    ['doppelte Feld-IDs', { ...definition, fields: [many, notes, many] }, '/definition/fields/2/id', 'unique_ids'],
    [
      'doppelte Options-IDs',
      { ...definition, fields: [{ ...many, options: [many.options[0], many.options[0]] }] },
      '/definition/fields/0/options/1/id',
      'unique_ids'
    ],
    ['eingebettete Rechte', { ...definition, permissions: ['read'] }, '/definition/permissions', 'unknown_field'],
    [
      'ein Skript als Feldart',
      { ...definition, fields: [{ ...notes, kind: 'script' }] },
      '/definition/fields/0/kind',
      'allowed_value'
    ],
    [
      'ein Skript am Feld',
      { ...definition, fields: [{ ...notes, onChange: 'run()' }] },
      '/definition/fields/0/onChange',
      'unknown_field'
    ],
    [
      'eine Antwort am Feld',
      { ...definition, fields: [{ ...notes, value: 'geheim' }] },
      '/definition/fields/0/value',
      'unknown_field'
    ],
    [
      'Antworten an der Definition',
      { ...definition, answers: { reason: 'x' } },
      '/definition/answers',
      'unknown_field'
    ],
    [
      'Optionen an einem Textfeld',
      { ...definition, fields: [{ ...notes, options: many.options }] },
      '/definition/fields/0/options',
      'unknown_field'
    ],
    [
      'eine Auswahl mit einer Option',
      { ...definition, fields: [{ ...many, options: [many.options[0]] }] },
      '/definition/fields/0/options',
      'too_few'
    ],
    [
      'mehr als 20 Felder',
      { ...definition, fields: Array.from({ length: 21 }, (_, index) => ({ ...notes, id: `f${index}` })) },
      '/definition/fields',
      'too_many'
    ],
    [
      'mehr als 20 Optionen',
      {
        ...definition,
        fields: [{ ...many, options: Array.from({ length: 21 }, (_, index) => ({ id: `o${index}`, label: 'O' })) }]
      },
      '/definition/fields/0/options',
      'too_many'
    ],
    [
      'ein zu langer Anzeigename',
      { ...definition, fields: [{ ...notes, label: long }] },
      '/definition/fields/0/label',
      'too_long'
    ],
    ['ein zu langer Titel', { ...definition, title: long }, '/definition/title', 'too_long'],
    ['keine Felder', { ...definition, fields: [] }, '/definition/fields', 'too_few'],
    ['keine positive Version', { ...definition, version: 0 }, '/definition/version', 'out_of_range']
  ]
  it.each(REFUSALS)('lehnt %s vor der Speicherung mit Feldpfad und Regel ab', async (_name, invalid, path, rule) => {
    const agent = await harness.agent()
    for (const action of ['validate', 'save']) {
      const refused = await agent.call('define_component', { ...release, action, definition: invalid })
      expect(refused).toMatchObject({
        isError: true,
        structured: { reason: 'invalid_input', path, rule, docs: 'definitions' }
      })
    }
    expect(files.has(FILE)).toBe(false)
  })

  it('get_docs definitions: das Beispiel besteht, jeder dokumentierte Fehlerfall hat hier einen echten Fall', async () => {
    const agent = await harness.agent()
    const doc = (await agent.call('get_docs', { path: 'definitions' })).structured
    const example = (doc['example'] as { arguments: Record<string, unknown> }).arguments
    expect((await agent.call('define_component', { ...example, action: 'validate' })).structured).toMatchObject({
      state: 'valid'
    })
    const pattern = (path: string) => new RegExp(`^${path.replace(/<i>/g, '\\d+').replace(/<id>/g, '[a-zA-Z]+')}$`)
    const shown = REFUSALS.map(([, , path, rule]) => ({ path, rule }))
    for (const error of DEFINITION_ERRORS) {
      if (!('rule' in error)) continue
      expect(
        shown.some(({ path, rule }) => rule === error.rule && pattern(error.path).test(path)),
        `${error.path} ${error.rule}`
      ).toBe(true)
    }
    const { tools } = await agent.client.listTools()
    const define = tools.find((tool) => tool.name === 'define_component')!
    expect(define.inputSchema.required).toEqual(['requestKey', 'action', 'definition'])
  })

  it('kennt kein Ziel und keine Herkunft in der Eingabe: keine Schreibrechte außerhalb des lokalen Bereichs', async () => {
    const agent = await harness.agent()
    for (const extra of [{ origin: 'team' }, { scope: 'personal' }, { path: '.minimap/components/x.json' }]) {
      const refused = await agent.call('define_component', { ...release, ...extra })
      expect(refused.structured).toMatchObject({ reason: 'invalid_input', rule: 'unknown_field' })
    }
    expect(files.has(FILE)).toBe(false)
  })
})

describe('Suche und Abruf eigener Komponenten (Ticket 59)', () => {
  it('nennt nur Definitionen mit ID, Titel, Herkunft und Versionen und liest eine genaue Version ohne Antworten', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const next = { ...definition, version: 2, title: 'Release-Check mit Termin' }
    await agent.call('define_component', { ...release, requestKey: 'release-check-2', definition: next })
    const listed = await agent.call('list_templates', { kind: 'component', query: 'release' })
    expect(listed.structured).toEqual({
      components: [
        {
          id: 'release.check',
          title: 'Release-Check mit Termin',
          origin: 'own',
          version: 2,
          versions: [1, 2],
          // Ticket 60: Der Controller rendert den Typ component; ohne ihn bliebe es `false` (siehe unten).
          available: true
        }
      ]
    })
    expect((await agent.call('list_templates', { kind: 'component', query: 'gibt es nicht' })).structured).toEqual({
      components: []
    })
    // Q95: Die Definitionen des Agenten tragen die eigene Herkunft `own`; `project` und `team` gehören dem Klickweg aus 23.
    for (const scope of ['team', 'project'])
      expect((await agent.call('list_templates', { kind: 'component', scope })).structured).toEqual({
        components: []
      })
    expect((await agent.call('list_templates', { kind: 'component', scope: 'own' })).structured).toMatchObject({
      components: [{ id: 'release.check', origin: 'own' }]
    })
    // Vorlagen haben die Herkunft nie: dieselbe Suche ohne `kind` findet keine, statt abzuweisen.
    expect((await agent.call('list_templates', { scope: 'own' })).structured).toEqual({ templates: [] })
    const first = await agent.call('get_template', { kind: 'component', id: 'release.check', version: 1 })
    expect(first.structured).toMatchObject({ kind: 'component', id: 'release.check', version: 1, origin: 'own' })
    expect(first.structured['definition']).toEqual(definition)
    expect(Object.keys(first.structured).sort()).toEqual(
      ['available', 'definition', 'id', 'kind', 'origin', 'returns', 'title', 'version'].sort()
    )
  })

  it('weist unbekannte IDs und Versionen geschlossen ab und lässt die Vorlagen unverändert', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    expect(
      (await agent.call('get_template', { kind: 'component', id: 'release.check', version: 3 })).structured
    ).toEqual({
      reason: 'unsupported',
      path: '/version'
    })
    expect((await agent.call('get_template', { kind: 'component', id: 'other', version: 1 })).structured).toEqual({
      reason: 'unsupported',
      path: '/id'
    })
    const templates = (await agent.call('list_templates', {})).structured['templates'] as { id: string }[]
    expect(templates.length).toBeGreaterThan(0)
    expect(templates.some((template) => template.id === 'release.check')).toBe(false)
    expect((await agent.call('get_template', { id: 'release.check', version: 1 })).structured).toMatchObject({
      reason: 'unsupported'
    })
  })
})

describe('Bereich der Verbindung (Ticket 59)', () => {
  it('zeigt einer anderen Umgebung weder Liste noch Definition: gleich wie eine unbekannte', async () => {
    const memory = memoryAppData()
    const library = createComponentLibrary({
      stored: interactionProfileOf(memory.appData).components,
      sameEnvironment: (a, b) => a === b
    })
    const layer = createComponents({ controller: createCatalog({ controller }), library })
    const signal = new AbortController().signal
    const callerIn = (environmentId: string) => ({
      environmentId,
      principal: 'claude',
      sessionId: sessionB,
      runId: 'run-1'
    })
    const saved = await layer.call(callerIn('/a'), { tool: 'define_component', input: release as never }, signal)
    expect(saved).toEqual({ value: { componentId: 'release.check', version: 1, state: 'saved' } })
    const get = { tool: 'get_template', input: { kind: 'component', id: 'release.check', version: 1 } } as const
    expect(await layer.call(callerIn('/b'), get, signal)).toEqual({ reason: 'unsupported', path: '/id' })
    expect(await layer.call(callerIn('/a'), get, signal)).toMatchObject({ value: { id: 'release.check' } })
    const list = { tool: 'list_templates', input: { kind: 'component' } } as const
    expect(await layer.call(callerIn('/b'), list, signal)).toEqual({ value: { components: [] } })
  })
})
