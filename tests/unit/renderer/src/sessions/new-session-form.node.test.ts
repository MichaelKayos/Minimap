import { describe, expect, it } from 'vitest'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import {
  isStartShortcut,
  optionSummary,
  resolveInitialProvider,
  startRequest,
  ticketLinkFor,
  type NewSessionInput
} from '@src/renderer/src/sessions/new-session-form'

const input = (fields: Partial<NewSessionInput> = {}): NewSessionInput => ({
  providerId: 'claude',
  folder: '',
  model: '',
  effort: '',
  profile: '',
  name: '',
  prompt: '',
  ...fields
})

describe('Eingeklappte Zeile der Optionen', () => {
  const options = {
    models: [
      { value: '' as const, label: 'Standard' },
      { value: 'opus' as const, label: 'Opus' }
    ],
    geminiModels: [
      { value: '' as const, label: 'Standard' },
      { value: 'gemini-4-neon-high', label: 'Gemini 4 Neon High' }
    ],
    efforts: [
      { value: '' as const, label: 'Standard' },
      { value: 'high' as const, label: 'high' }
    ],
    profiles: {
      claude: [
        { value: '' as const, label: 'Standard' },
        { value: 'read-only' as const, label: 'Nur lesen' }
      ],
      gemini: [
        { value: '' as const, label: 'Standard' },
        { value: 'workspace' as const, label: 'Arbeitsordner freigeben' }
      ]
    }
  }

  const providerLabels = { claude: 'Claude', gemini: 'Gemini' }
  const values = (fields: Partial<NewSessionInput>) =>
    optionSummary(options, input(fields), 'Standard', providerLabels).map((item) => `${item.key}=${item.value}`)

  it('sagt je Einstellung „Standard“, wenn nichts gewählt ist', () => {
    expect(values({})).toEqual(['provider=Claude', 'model=Standard', 'effort=Standard', 'permissionMode=Standard'])
  })

  it('nennt die Beschriftung der Wahl für Claude', () => {
    expect(values({ model: 'opus', profile: 'read-only' })).toEqual([
      'provider=Claude',
      'model=Opus',
      'effort=Standard',
      'permissionMode=Nur lesen'
    ])
  })

  it('nennt Anbieter, Modell, Aufwand und Profil für Gemini', () => {
    expect(values({ providerId: 'gemini', model: 'gemini-4-neon-high', profile: 'workspace', effort: 'high' })).toEqual(
      ['provider=Gemini', 'model=Gemini 4 Neon High', 'effort=high', 'permissionMode=Arbeitsordner freigeben']
    )
  })

  it('fällt auf den Wert zurück, wenn die Liste ihn nicht kennt', () => {
    expect(values({ effort: 'max' })).toEqual([
      'provider=Claude',
      'model=Standard',
      'effort=max',
      'permissionMode=Standard'
    ])
  })
})

describe('Anfrage zum Start', () => {
  it('macht aus „Standard“ (leer) ein fehlendes Feld', () => {
    expect(startRequest(input({ folder: 'src', name: 'n', prompt: 'p' }))).toEqual({
      providerId: 'claude',
      folder: 'src',
      model: undefined,
      effort: undefined,
      profile: undefined,
      name: 'n',
      prompt: 'p'
    })
  })

  it('übernimmt die Wahl für Claude', () => {
    const request = startRequest(input({ model: 'opus', effort: 'high', profile: 'read-only' }))
    expect(request).toMatchObject({ providerId: 'claude', model: 'opus', effort: 'high', profile: 'read-only' })
  })

  it('übergibt providerId und Profil für Gemini, ohne Arbeitsstand-Zugang', () => {
    const request = startRequest(
      input({
        providerId: 'gemini',
        model: 'gemini-4-neon-high',
        profile: 'workspace',
        effort: 'medium',
        workContexts: true
      })
    )
    expect(request).toEqual({
      providerId: 'gemini',
      folder: '',
      model: 'gemini-4-neon-high',
      effort: 'medium',
      profile: 'workspace',
      name: '',
      prompt: ''
    })
  })
})

describe('Verknüpfung mit einem Ticket', () => {
  const preset = (moveTo?: { id: string; title: string }): DialogPreset => ({
    name: '',
    prompt: '',
    ticket: { path: '.scratch/a/issues/01.md', label: '#01', moveTo, defaultMove: false, alreadyLinked: false }
  })

  it('gibt ohne Vorgabe und ohne Wahl keine Verknüpfung', () => {
    expect(ticketLinkFor(undefined, true, undefined)).toBeUndefined()
    expect(ticketLinkFor({ name: '', prompt: '' }, true, undefined)).toBeUndefined()
  })

  it('wechselt die Spalte nur, wenn der Haken gesetzt ist', () => {
    const moving = preset({ id: 'doing', title: 'Doing' })
    expect(ticketLinkFor(moving, true, undefined)).toEqual({ path: '.scratch/a/issues/01.md', stage: 'doing' })
    expect(ticketLinkFor(moving, false, undefined)).toEqual({ path: '.scratch/a/issues/01.md', stage: undefined })
  })

  it('wechselt keine Spalte, wenn es keine Zielspalte gibt', () => {
    expect(ticketLinkFor(preset(), true, undefined)).toEqual({ path: '.scratch/a/issues/01.md', stage: undefined })
  })

  it('nimmt ohne Ticket-Block die Wahl im Feld „Verknüpfen mit“ (sessions/60)', () => {
    const link = { path: 'x.md', stage: 's' }
    expect(ticketLinkFor({ name: '', prompt: '', link }, false, link)).toBe(link)
    expect(ticketLinkFor({ name: '', prompt: '', link }, false, { feature: 'beta' })).toEqual({ feature: 'beta' })
    expect(ticketLinkFor({ name: '', prompt: '', link }, false, undefined)).toBeUndefined()
    expect(ticketLinkFor(undefined, false, { feature: 'alpha' })).toEqual({ feature: 'alpha' })
  })

  it('lässt mit Ticket-Block das Ticket gelten, nicht die Wahl im Feld', () => {
    expect(ticketLinkFor(preset(), false, { feature: 'alpha' })).toEqual({
      path: '.scratch/a/issues/01.md',
      stage: undefined
    })
  })
})

describe('Tastenkürzel zum Starten', () => {
  const key = (fields: object) => ({ key: 'Enter', repeat: false, isComposing: false, ...fields })

  it('startet mit Strg+Enter, wenn Strg das Kürzel ist', () => {
    expect(isStartShortcut(key({ ctrlKey: true }), 'ctrlKey')).toEqual({ matches: true, start: true })
  })

  it('braucht Cmd statt Strg auf dem Mac', () => {
    expect(isStartShortcut(key({ ctrlKey: true }), 'metaKey').matches).toBe(false)
    expect(isStartShortcut(key({ metaKey: true }), 'metaKey').start).toBe(true)
  })

  it('übergeht Enter ohne Modifikator und andere Tasten', () => {
    expect(isStartShortcut(key({}), 'ctrlKey').matches).toBe(false)
    expect(isStartShortcut(key({ key: 'a', ctrlKey: true }), 'ctrlKey').matches).toBe(false)
  })

  it('erkennt das Kürzel, startet aber nicht bei gehaltener Taste oder IME-Eingabe', () => {
    expect(isStartShortcut(key({ ctrlKey: true, repeat: true }), 'ctrlKey')).toEqual({ matches: true, start: false })
    expect(isStartShortcut(key({ ctrlKey: true, isComposing: true }), 'ctrlKey')).toEqual({
      matches: true,
      start: false
    })
  })
})

describe('Anfänglicher Anbieter (gemini-integration/06)', () => {
  const providers = [
    { id: 'claude' as const, state: 'unavailable' as const },
    { id: 'gemini' as const, state: 'ready' as const }
  ]
  const states = (map: Partial<Record<string, 'checking' | 'ready' | 'signed-out' | 'unavailable'>>) => (id: string) =>
    map[id]

  it('nimmt die Vorbelegung, wenn sie bereit oder ihr Stand noch unbekannt ist', () => {
    const base = { defaultProvider: 'claude' as const, providers }
    expect(resolveInitialProvider({ ...base, presetProvider: 'gemini', stateOf: states({ gemini: 'ready' }) })).toBe(
      'gemini'
    )
    expect(resolveInitialProvider({ ...base, presetProvider: 'gemini', stateOf: states({}) })).toBe('gemini')
  })

  it('fällt von einer gesperrten Vorbelegung auf den Standard der Einstellungen zurück', () => {
    expect(
      resolveInitialProvider({
        presetProvider: 'gemini',
        defaultProvider: 'claude',
        providers,
        stateOf: states({ gemini: 'signed-out', claude: 'ready' })
      })
    ).toBe('claude')
  })

  it('nimmt sonst den ersten bereiten Anbieter, und ohne einen den Standardanbieter', () => {
    const blocked = states({ claude: 'unavailable', gemini: 'ready' })
    expect(resolveInitialProvider({ defaultProvider: 'claude', providers, stateOf: blocked })).toBe('gemini')
    expect(
      resolveInitialProvider({
        defaultProvider: 'gemini',
        providers: [{ id: 'gemini', state: 'checking' }],
        stateOf: states({ gemini: 'checking' })
      })
    ).toBe('claude')
  })
})
