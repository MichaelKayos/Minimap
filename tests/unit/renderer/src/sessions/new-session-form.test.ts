import { describe, expect, it } from 'vitest'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import {
  isStartShortcut,
  optionSummary,
  startRequest,
  ticketLinkFor,
  type NewSessionInput
} from '@src/renderer/src/sessions/new-session-form'

const input = (fields: Partial<NewSessionInput> = {}): NewSessionInput => ({
  folder: '',
  model: '',
  effort: '',
  permissionMode: '',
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
    efforts: [
      { value: '' as const, label: 'Standard' },
      { value: 'high' as const, label: 'high' }
    ],
    permissionModes: [
      { value: '' as const, label: 'Standard' },
      { value: 'plan' as const, label: 'Planen' }
    ]
  }

  const values = (fields: Partial<NewSessionInput>) =>
    optionSummary(options, input(fields), 'Standard').map((item) => `${item.key}=${item.value}`)

  it('sagt je Einstellung „Standard“, wenn nichts gewählt ist', () => {
    expect(values({})).toEqual(['model=Standard', 'effort=Standard', 'permissionMode=Standard'])
  })

  it('nennt die Beschriftung der Wahl', () => {
    expect(values({ model: 'opus', permissionMode: 'plan' })).toEqual([
      'model=Opus',
      'effort=Standard',
      'permissionMode=Planen'
    ])
  })

  it('fällt auf den Wert zurück, wenn die Liste ihn nicht kennt', () => {
    expect(values({ effort: 'max' })).toEqual(['model=Standard', 'effort=max', 'permissionMode=Standard'])
  })
})

describe('Anfrage zum Start', () => {
  it('macht aus „Standard“ (leer) ein fehlendes Feld', () => {
    expect(startRequest(input({ folder: 'src', name: 'n', prompt: 'p' }))).toEqual({
      folder: 'src',
      model: undefined,
      effort: undefined,
      permissionMode: undefined,
      name: 'n',
      prompt: 'p'
    })
  })

  it('übernimmt die Wahl', () => {
    const request = startRequest(input({ model: 'opus', effort: 'high', permissionMode: 'plan' }))
    expect(request).toMatchObject({ model: 'opus', effort: 'high', permissionMode: 'plan' })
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
