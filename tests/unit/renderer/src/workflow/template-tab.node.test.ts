import { describe, expect, it } from 'vitest'
import type { TemplateLists } from '@src/shared/workflow/templates'
import { templateFile } from '../components/workflow/test-support'
import { entryState, type TemplateDraft } from '@src/renderer/src/workflow/template-form'
import {
  canSaveDraft,
  draftToOpen,
  entryRowOf,
  hasSomethingToSeed,
  modelValue,
  newDraft,
  originOf,
  providerValue,
  reasonOf,
  renamed,
  seedCounts,
  shadowKind,
  targetValue,
  unknownTargetOf,
  withModel,
  withProvider,
  withTarget,
  WORKFLOW_TARGET
} from '@src/renderer/src/workflow/template-tab'

const lists = (more: Partial<TemplateLists> = {}): TemplateLists => ({ repo: [], local: [], invalid: [], ...more })
const draft = (more: Partial<TemplateDraft> = {}): TemplateDraft => ({
  id: 'x',
  origin: 'local',
  name: 'X',
  description: '',
  entries: ['ticket'],
  defaults: [],
  prompt: 'p',
  ...more
})

describe('Entwurf beim Öffnen', () => {
  it('legt eine neue Vorlage lokal an, am Einstieg „Ticket“, mit der ID aus dem Namen', () => {
    expect(newDraft('Neue Vorlage', lists())).toEqual({
      id: 'neue-vorlage',
      origin: 'local',
      name: 'Neue Vorlage',
      description: '',
      entries: ['ticket'],
      defaults: [],
      prompt: ''
    })
  })

  it('nimmt eine freie ID, wenn die aus dem Namen vergeben ist (auch durch eine Datei, die nicht taugt)', () => {
    expect(newDraft('Neue Vorlage', lists({ repo: [templateFile('neue-vorlage')] })).id).toBe('neue-vorlage-2')
    expect(newDraft('Neue Vorlage', lists({ invalid: [{ origin: 'local', file: 'neue-vorlage.md' }] })).id).toBe(
      'neue-vorlage-2'
    )
  })

  it('öffnet eine Datei an ihrem Ort und eine Vorgabe als lokale Datei', () => {
    expect(draftToOpen(templateFile('a', { name: 'A', origin: 'repo' }), lists()).origin).toBe('repo')
    expect(draftToOpen(templateFile('a', { name: 'A', origin: 'builtin' }), lists())).toMatchObject({
      id: 'a',
      origin: 'local'
    })
  })

  it('gibt einer Vorgabe, deren ID schon eine Datei trägt, eine freie ID', () => {
    const open = draftToOpen(
      templateFile('a', { name: 'Alpha', origin: 'builtin' }),
      lists({ repo: [templateFile('a')] })
    )
    expect(open.id).toBe('alpha')
    const same = draftToOpen(
      templateFile('alpha', { name: 'Alpha', origin: 'builtin' }),
      lists({ repo: [templateFile('alpha')] })
    )
    expect(same.id).toBe('alpha-2')
  })

  it('lässt die ID einer Datei, die schon belegt ist, wie sie ist', () => {
    expect(
      draftToOpen(
        templateFile('a', { name: 'Alpha', origin: 'local' }),
        lists({ local: [templateFile('a', { origin: 'local' })] })
      ).id
    ).toBe('a')
  })
})

describe('Name und ID', () => {
  it('lässt die ID dem Namen folgen, solange die Vorlage neu ist', () => {
    expect(renamed(draft({ id: 'alt' }), 'Mein Bug-Check', true, lists())).toMatchObject({
      name: 'Mein Bug-Check',
      id: 'mein-bug-check'
    })
  })

  it('behält den Dateinamen, sobald es die Datei gibt', () => {
    expect(renamed(draft({ id: 'alt' }), 'Mein Bug-Check', false, lists())).toMatchObject({
      name: 'Mein Bug-Check',
      id: 'alt'
    })
  })

  it('weicht eigenen und fremden IDs aus', () => {
    expect(renamed(draft(), 'Grilling', true, lists({ repo: [templateFile('grilling')] })).id).toBe('grilling-2')
  })
})

describe('canSaveDraft', () => {
  const base = { hasDraft: true, problem: undefined, busy: false, dirty: false, isNew: false, isBuiltin: false }

  it('speichert eine geänderte Datei, eine neue und eine Vorgabe, aber keine unveränderte Datei', () => {
    expect(canSaveDraft({ ...base, dirty: true })).toBe(true)
    expect(canSaveDraft({ ...base, isNew: true })).toBe(true)
    expect(canSaveDraft({ ...base, isBuiltin: true })).toBe(true)
    expect(canSaveDraft(base)).toBe(false)
  })

  it('sperrt ohne Entwurf, mit Mangel oder beim Schreiben', () => {
    expect(canSaveDraft({ ...base, dirty: true, hasDraft: false })).toBe(false)
    expect(canSaveDraft({ ...base, dirty: true, problem: 'name' })).toBe(false)
    expect(canSaveDraft({ ...base, dirty: true, busy: true })).toBe(false)
  })
})

describe('Zielspalte', () => {
  it('ohne Ziel gilt „wie Workflow“', () => {
    expect(targetValue({})).toBe(WORKFLOW_TARGET)
    expect(targetValue({ target: '' })).toBe('')
    expect(targetValue({ target: 'verify' })).toBe('verify')
  })

  it('wählt eine Spalte, „Spalte bleibt“ (leer) oder wieder „wie Workflow“', () => {
    expect(withTarget(draft(), 'verify').target).toBe('verify')
    expect(withTarget(draft(), '').target).toBe('')
    expect(withTarget(draft({ target: 'verify' }), WORKFLOW_TARGET)).not.toHaveProperty('target')
  })

  it('hält ein Ziel, das es nicht mehr gibt, auswählbar', () => {
    expect(unknownTargetOf({ target: 'alt' }, ['ready', 'verify'])).toBe('alt')
    expect(unknownTargetOf({ target: 'ready' }, ['ready'])).toBeUndefined()
    expect(unknownTargetOf({ target: '' }, ['ready'])).toBeUndefined()
    expect(unknownTargetOf({}, ['ready'])).toBeUndefined()
    expect(unknownTargetOf(undefined, [])).toBeUndefined()
  })

  it('liest den Ort aus dem Feld', () => {
    expect([originOf('repo'), originOf('local'), originOf('x')]).toEqual(['repo', 'local', 'local'])
  })

  it('setzt und löscht Anbieter und Modell im Entwurf', () => {
    expect(providerValue({})).toBe('')
    expect(providerValue({ provider: 'gemini' })).toBe('gemini')
    expect(withProvider(draft(), 'gemini').provider).toBe('gemini')
    expect(withProvider(draft({ provider: 'gemini' }), '')).not.toHaveProperty('provider')
    expect(withProvider(draft(), 'unbekannt')).not.toHaveProperty('provider')

    expect(modelValue({})).toBe('')
    expect(modelValue({ model: 'opus' })).toBe('opus')
    expect(withModel(draft(), 'gemini-4-neon-high').model).toBe('gemini-4-neon-high')
    expect(withModel(draft({ model: 'opus' }), '')).not.toHaveProperty('model')
    expect(withModel(draft(), 'ungueltig mit leerzeichen')).not.toHaveProperty('model')
  })
})

describe('entryRowOf', () => {
  const winner = templateFile('w', { name: 'Gewinner' })
  const words = {
    notOffered: 'nicht angeboten',
    implicit: 'gilt',
    noDefault: 'kein Standard',
    overruled: (name: string) => `überstimmt von ${name}`,
    otherDefault: (name: string) => `Standard: ${name}`
  }

  it('übersetzt jeden Zustand in Text, Markierung und Knopf „Zum Standard machen“', () => {
    expect(entryRowOf({ kind: 'off' }, words)).toEqual({ standard: false, text: 'nicht angeboten', canMake: false })
    expect(entryRowOf({ kind: 'default' }, words)).toEqual({ standard: true, text: undefined, canMake: false })
    expect(entryRowOf({ kind: 'implicit' }, words)).toEqual({ standard: false, text: 'gilt', canMake: true })
    expect(entryRowOf({ kind: 'overruled', by: winner }, words)).toEqual({
      standard: false,
      text: 'überstimmt von Gewinner',
      canMake: false
    })
    expect(entryRowOf({ kind: 'other', by: winner }, words)).toEqual({
      standard: false,
      text: 'Standard: Gewinner',
      canMake: true
    })
    expect(entryRowOf({ kind: 'other', by: undefined }, words)).toEqual({
      standard: false,
      text: 'kein Standard',
      canMake: true
    })
  })

  it('passt zu dem, was entryState für einen Entwurf sagt', () => {
    const other = templateFile('o', { name: 'Anderer', entries: ['ticket'], defaults: ['ticket'], origin: 'repo' })
    const state = entryState(
      draft({ id: 'mine', entries: ['ticket', 'session'] }),
      'ticket',
      lists({ repo: [other] }),
      undefined,
      []
    )
    expect(entryRowOf(state, words)).toEqual({ standard: false, text: 'Standard: Anderer', canMake: true })
    expect(
      entryRowOf(entryState(draft({ entries: ['ticket', 'session'] }), 'session', lists(), undefined, []), words)
    ).toMatchObject({ canMake: true })
  })
})

describe('shadowKind', () => {
  const local = draft({ id: 'a', origin: 'local' })
  const repo = draft({ id: 'a', origin: 'repo' })
  const both = lists({ repo: [templateFile('a')], local: [templateFile('a', { origin: 'local' })] })

  it('sagt, dass die lokale die Repo-Vorlage verdeckt, und umgekehrt', () => {
    expect(shadowKind(local, both, false, false)).toBe('shadowing')
    expect(shadowKind(repo, both, false, false)).toBe('shadowed')
  })

  it('schweigt ohne Gegenstück, bei neuen und eingebauten Vorlagen und ohne Entwurf', () => {
    expect(shadowKind(local, lists(), false, false)).toBeUndefined()
    expect(shadowKind(local, both, true, false)).toBeUndefined()
    expect(shadowKind(local, both, false, true)).toBeUndefined()
    expect(shadowKind(undefined, both, false, false)).toBeUndefined()
  })
})

describe('Ergebnisse', () => {
  it('ordnet Schreib- und Löschergebnisse zu', () => {
    expect(reasonOf({ kind: 'changed' })).toEqual({ kind: 'changed' })
    expect(reasonOf({ kind: 'exists' })).toEqual({ kind: 'exists' })
    expect(reasonOf({ kind: 'refused' })).toEqual({ kind: 'refused' })
    expect(reasonOf({ kind: 'failed', reason: 'exists', entry: 'a.md' })).toEqual({
      kind: 'failed',
      message: 'a.md: Dort gibt es schon etwas.'
    })
    expect(reasonOf({ kind: 'deleted' })).toEqual({ kind: 'none' })
    expect(reasonOf({ kind: 'missing' })).toEqual({ kind: 'none' })
  })

  it('zählt angelegte und ausgelassene Vorgaben', () => {
    const entries = [{ action: 'create' }, { action: 'skip' }, { action: 'create' }] as const
    expect(seedCounts(entries)).toEqual({ created: 2, skipped: 1 })
    expect(seedCounts([])).toEqual({ created: 0, skipped: 0 })
    expect(hasSomethingToSeed(entries)).toBe(true)
    expect(hasSomethingToSeed([{ action: 'skip' }])).toBe(false)
  })
})
