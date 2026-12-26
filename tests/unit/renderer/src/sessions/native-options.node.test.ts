import { describe, expect, it } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import {
  accessOf,
  canApprove,
  firstOptions,
  nextOptions,
  permissionItems,
  selectModel,
  sessionModel,
  sessionTools
} from '@src/renderer/src/sessions/native-options'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'
import { permittedNativeProfiles, type NativeCapabilities } from '@src/shared/sessions/native-provider'

const model = { id: 'g2', efforts: ['low', 'high'], defaultEffort: 'high' }
it('trennt eine deaktivierte Shell von einer nicht bestätigten Freigabe', () => {
  const data: NativeCapabilities = {
    version: '1',
    profiles: ['read-only', 'approval', 'workspace'],
    models: [model],
    features: {
      stream: 'confirmed',
      sandbox: 'confirmed',
      'file-approval': 'confirmed',
      'command-approval': 'unsupported'
    }
  }
  expect(permittedNativeProfiles(data)).toEqual(['read-only', 'approval'])
  data.features['command-approval'] = 'unconfirmed'
  expect(permittedNativeProfiles(data)).toEqual(['read-only'])
  data.features['workspace-write'] = 'confirmed'
  expect(permittedNativeProfiles(data)).toEqual(['read-only', 'workspace'])
  data.features.sandbox = 'unconfirmed'
  expect(permittedNativeProfiles(data)).toEqual([])
  data.features['no-tools'] = 'confirmed'
  expect(permittedNativeProfiles(data)).toEqual(['read-only'])
  data.features.stream = 'unsupported'
  expect(permittedNativeProfiles(data)).toEqual([])
})
it.each([
  ['low', 'high', 'low', false],
  ['medium', 'high', 'high', true],
  ['medium', null, null, true],
  [null, null, null, false]
] as const)('wechselt von %s auf die bestätigte Stufe %s', (effort, defaultEffort, expected, adjusted) => {
  expect(selectModel({ ...model, defaultEffort }, effort)).toEqual({ model: 'g2', effort: expected, adjusted })
})
it('sperrt Freigaben ohne bestätigte Grenzen und getrennte Anfragen', () => {
  const data = {
    version: '1',
    profiles: ['approval' as const],
    models: [model],
    features: { stream: 'confirmed' as const, sandbox: 'confirmed' as const, 'file-approval': 'confirmed' as const }
  }
  expect(canApprove(data)).toBe(false)
  expect(canApprove({ ...data, features: { ...data.features, 'command-approval': 'confirmed' } })).toBe(true)
})

describe('Vorgabe eines neuen Chats (remote-control, Entscheidung 13)', () => {
  const able = (
    commands: 'confirmed' | 'unsupported',
    profiles: NativeCapabilities['profiles']
  ): NativeCapabilities => ({
    version: '1',
    models: [model],
    profiles,
    features: {
      stream: 'confirmed',
      sandbox: 'confirmed',
      'file-approval': 'confirmed',
      'command-approval': commands
    }
  })

  it('fragt vor Dateien und Befehlen, sonst nur vor Dateien, sonst liest er nur', () => {
    expect(firstOptions(able('confirmed', ['read-only', 'approval', 'full']))).toEqual({
      model: 'g2',
      effort: 'high',
      profile: 'approval',
      shell: true
    })
    const files = firstOptions(able('unsupported', ['read-only', 'approval']))
    expect(files).toEqual({ model: 'g2', effort: 'high', profile: 'approval' })
    expect(firstOptions(able('confirmed', ['read-only']))).toMatchObject({ profile: 'read-only' })
  })

  it('behält eine getroffene Wahl und nimmt nie ein Profil ohne Einzelfreigabe mit', () => {
    const data = able('confirmed', ['read-only', 'approval', 'full'])
    const chosen = { model: 'g2', effort: null }
    expect(nextOptions(data, { ...chosen, profile: 'read-only' })).not.toHaveProperty('shell')
    expect(nextOptions(data, { ...chosen, profile: 'approval' })).not.toHaveProperty('shell')
    expect(nextOptions(data, { ...chosen, profile: 'approval', shell: true })).toHaveProperty('shell', true)
    expect(nextOptions(data, { ...chosen, profile: 'full' })).toMatchObject({ profile: 'read-only' })
    expect(nextOptions(data)).toMatchObject({ profile: 'read-only' })
  })
})

describe('Zugriff einer nativen Session (infrastructure/27)', () => {
  const options = { model: 'm', effort: null, profile: 'approval' as const }

  it('zeigt beim Planen den Plan, sonst den der laufenden Session oder des Entwurfs; Freigabe mit Befehlen heißt shell', () => {
    expect(accessOf(true, undefined, options)).toBe('plan')
    expect(accessOf(false, undefined, options)).toBe('approval')
    expect(accessOf(false, undefined, { ...options, shell: true })).toBe('shell')
    expect(accessOf(false, { ...options, profile: 'read-only' }, options)).toBe('read-only')
  })

  it('bietet Lesen, Planen und Freigabe; Befehle, Arbeitsbereich und ohne Rückfrage nur, wenn der Anbieter sie kann', () => {
    const words = m().nativeOptions
    const plain = permissionItems({
      profiles: ['read-only'],
      approval: false,
      commands: false,
      planAvailable: false,
      planReserved: false,
      claude: false
    })
    expect(plain.map(({ key }) => key)).toEqual(['read-only', 'plan', 'approval'])
    expect(plain.find(({ key }) => key === 'plan')).toMatchObject({
      disabled: true,
      detail: m().nativePlan.explanation
    })
    expect(plain.find(({ key }) => key === 'approval')).toMatchObject({
      label: words.profiles.approval,
      disabled: true
    })
    const full = permissionItems({
      profiles: ['read-only', 'approval', 'workspace', 'full'],
      approval: true,
      commands: true,
      planAvailable: true,
      planReserved: true,
      claude: false
    })
    expect(full.map(({ key }) => key)).toEqual(['read-only', 'plan', 'approval', 'shell', 'workspace', 'full'])
    expect(full.find(({ key }) => key === 'workspace')).toMatchObject({ detail: words.workspaceHint })
    expect(full.find(({ key }) => key === 'full')).toMatchObject({
      label: words.profiles.full,
      detail: words.bypassHint
    })
    expect(full.find(({ key }) => key === 'plan')).toMatchObject({ disabled: false, detail: m().nativePlan.reserved })
    expect(full.find(({ key }) => key === 'approval')).toMatchObject({ label: words.fileApproval, disabled: false })
  })

  it('nennt beim Arbeitsbereich von Claude einen eigenen Hinweis, denn er ändert nur Dateien', () => {
    const items = permissionItems({
      profiles: ['read-only', 'workspace'],
      approval: false,
      commands: false,
      planAvailable: true,
      planReserved: false,
      claude: true
    })
    expect(items.find(({ key }) => key === 'workspace')).toMatchObject({ detail: m().nativeOptions.autoEditHint })
  })
})

it('nennt das Modell der Session: des laufenden Laufs, sonst des letzten, vor dem ersten Lauf keines (G22)', () => {
  const config = { model: 'gemma3:1b', effort: null, profile: 'approval' as const, cwd: '/arbeit' }
  const base = { providerId: 'ollama', lastRun: null } as unknown as NativeSnapshot
  expect(sessionModel(undefined)).toBeUndefined()
  expect(sessionModel({ phase: 'draft', providerId: base.providerId })).toBeUndefined()
  expect(sessionModel({ ...base, phase: 'free' } as NativeSnapshot)).toBeUndefined()
  const ran = { runId: 'r', config, result: { kind: 'completed' } }
  expect(sessionModel({ ...base, phase: 'free', lastRun: ran } as NativeSnapshot)).toBe('gemma3:1b')
  const active = { ...base, phase: 'active', config: { ...config, model: 'qwen3:1.7b' } } as NativeSnapshot
  expect(sessionModel(active)).toBe('qwen3:1.7b')
})

it('liest, ob das Modell Werkzeuge kann, aus der Laufkonfiguration; vor dem ersten Lauf nichts (G37)', () => {
  const config = { model: 'gemma3:1b', effort: null, profile: 'approval' as const, cwd: '/arbeit' }
  const base = { providerId: 'ollama', lastRun: null } as unknown as NativeSnapshot
  expect(sessionTools(undefined)).toBeUndefined()
  expect(sessionTools({ phase: 'draft', providerId: base.providerId })).toBeUndefined()
  expect(sessionTools({ ...base, phase: 'free' } as NativeSnapshot)).toBeUndefined()
  // Ein Lauf ohne Angabe (älterer Stand, andere Anbieter) sagt nichts.
  const old = { runId: 'r', config, result: { kind: 'completed' } }
  expect(sessionTools({ ...base, phase: 'free', lastRun: old } as NativeSnapshot)).toBeUndefined()
  const abilities = { tools: false, thinking: false }
  const ran = { ...old, config: { ...config, abilities } }
  expect(sessionTools({ ...base, phase: 'free', lastRun: ran } as NativeSnapshot)).toBe(false)
  const active = { ...base, phase: 'active', config: { ...config, abilities: { tools: true, thinking: true } } }
  expect(sessionTools(active as NativeSnapshot)).toBe(true)
})
