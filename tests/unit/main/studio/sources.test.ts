import { describe, expect, it, vi } from 'vitest'
import { createStudioSources } from '@src/main/studio'
import type { AbsolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'

const env = 'C:/projekt' as AbsolutePath
const folder = '.minimap/studio/prototypes'
const proto = (id: string, source: object | null) =>
  JSON.stringify({ schema_version: 1, id, name: id, created_at: '2026-12-12T09:00:00Z', source })

const files = memoryFiles({
  [`${folder}/pr-01m9fht620fjwa6c2v.json`]: proto('pr-01m9fht620fjwa6c2v', {
    kind: 'url',
    origin: 'http://localhost:5173',
    route: '/kunden'
  }),
  [`${folder}/pr-01m9fht620fjwa6c2w.json`]: proto('pr-01m9fht620fjwa6c2w', {
    kind: 'url',
    origin: 'http://127.0.0.1:3000',
    route: '/',
    hmr_port: 24678
  }),
  [`${folder}/pr-01m9fh5nt0garhjtdh.json`]: proto('pr-01m9fh5nt0garhjtdh', { kind: 'file', path: 'docs/a.html' }),
  [`${folder}/pr-01m9ja00000000000c.json`]: '<<<<<<< HEAD\n{}\n>>>>>>> x\n'
})

describe('Registrierte Quellen des Studios (design-studio/11, S12)', () => {
  it('kennt eine Dev-Herkunft nur, wenn ein Prototyp der Umgebung sie nennt, mit ihrem HMR-Port', async () => {
    const sources = createStudioSources({ files, assignments: { of: () => ({}) }, sessionsOf: async () => [] })
    expect(await sources.registeredOrigin(env, 'http://localhost:5173')).toEqual({})
    expect(await sources.registeredOrigin(env, 'http://127.0.0.1:3000')).toEqual({ hmrPort: 24678 })
    expect(await sources.registeredOrigin(env, 'http://127.0.0.1:5173')).toBeUndefined()
    expect(await sources.registeredOrigin(env, 'http://localhost:5174')).toBeUndefined()
  })

  it('ohne Ablage ist keine Herkunft registriert', async () => {
    const sources = createStudioSources({
      files: memoryFiles({}),
      assignments: { of: () => ({}) },
      sessionsOf: async () => []
    })
    expect(await sources.registeredOrigin(env, 'http://localhost:5173')).toBeUndefined()
  })

  it('löst eine Datei gegen den Worktree der zugeordneten Session auf, sonst gegen den Ordner des Fensters', async () => {
    const id = 'pr-01m9fh5nt0garhjtdh'
    const sessionsOf = vi.fn(async () => [
      { id: sid('s-neu'), replaces: [sid('s-alt')], worktree: 'C:/projekt-wt/feature' },
      { id: sid('s-weg'), worktree: 'C:/projekt-wt/alt', worktreeRemoved: true as const }
    ])
    const of = (session: string) => () => ({ [id]: sid(session) })
    const root = (session: string, prototype: string | null = id) =>
      createStudioSources({ files, assignments: { of: of(session) }, sessionsOf }).fileRoot(env, prototype ?? undefined)
    const window = { root: env, where: 'window' }
    expect(await root('s-alt')).toEqual({ root: 'C:/projekt-wt/feature', where: 'session' })
    expect(await root('s-weg')).toEqual(window)
    expect(await root('s-unbekannt')).toEqual(window)
    expect(await root('s-alt', null)).toEqual(window)
    expect(await root('s-alt', 'kein-prototyp')).toEqual(window)
  })
})

describe('Ziel des Dev-Browsers aus dem Studio-Register (agent-driven-interactions/61)', () => {
  const kunden = 'pr-01m9fht620fjwa6c2v'
  const vite = 'pr-01m9fht620fjwa6c2w'
  const datei = 'pr-01m9fh5nt0garhjtdh'
  const ohneQuelle = 'pr-01m9fh5nt0garhjtdj'
  const kaputt = 'pr-01m9ja00000000000c'
  const register = memoryFiles({
    [`${folder}/${kunden}.json`]: proto(kunden, { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' }),
    [`${folder}/${vite}.json`]: proto(vite, { kind: 'url', origin: 'http://127.0.0.1:3000', route: '/' }),
    // Gleicher Name wie `kunden`, andere Session: zählt nur nach ID.
    [`${folder}/${datei}.json`]: JSON.stringify({
      schema_version: 1,
      id: datei,
      name: kunden,
      created_at: '2026-12-12T09:00:00Z',
      source: { kind: 'file', path: 'docs/a.html' }
    }),
    [`${folder}/${ohneQuelle}.json`]: proto(ohneQuelle, null),
    [`${folder}/${kaputt}.json`]: '<<<<<<< HEAD\n{}\n>>>>>>> x\n'
  })
  const sessionsOf = async () => [{ id: sid('s-neu'), replaces: [sid('s-alt')] }, { id: sid('s-b') }]
  const sourcesWith = (assigned: Record<string, string>) =>
    createStudioSources({
      files: register,
      assignments: { of: () => Object.fromEntries(Object.entries(assigned).map(([id, s]) => [id, sid(s)])) },
      sessionsOf
    })

  it('öffnet den einzigen zugeordneten Prototyp, auch unter der früheren ID der Session', async () => {
    const sources = sourcesWith({ [kunden]: 's-alt', [datei]: 's-b' })
    const target = { prototypeId: kunden, source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } }
    expect(await sources.sessionTarget(env, sid('s-neu'), undefined)).toEqual(target)
    expect(await sources.sessionTarget(env, sid('s-alt'), undefined)).toEqual(target)
  })

  it('gleichnamige Prototypen zweier Sessions bleiben getrennt: jede bekommt ihren eigenen', async () => {
    const sources = sourcesWith({ [kunden]: 's-neu', [datei]: 's-b' })
    expect(await sources.sessionTarget(env, sid('s-neu'))).toMatchObject({ prototypeId: kunden })
    expect(await sources.sessionTarget(env, sid('s-b'))).toEqual({
      prototypeId: datei,
      source: { kind: 'file', path: 'docs/a.html' }
    })
  })

  it('mehrere zugeordnete Prototypen ohne Wahl sind mehrdeutig; gewählt gilt genau der genannte', async () => {
    const sources = sourcesWith({ [kunden]: 's-neu', [vite]: 's-neu' })
    expect(await sources.sessionTarget(env, sid('s-neu'))).toEqual({ reason: 'ambiguous-prototype' })
    expect(await sources.sessionTarget(env, sid('s-neu'), vite)).toMatchObject({ prototypeId: vite })
  })

  it('ein Prototyp einer anderen Session, ein unbekannter und einer ohne Quelle werden abgelehnt', async () => {
    const sources = sourcesWith({ [kunden]: 's-neu', [datei]: 's-b', [ohneQuelle]: 's-neu', [kaputt]: 's-neu' })
    expect(await sources.sessionTarget(env, sid('s-neu'), datei)).toEqual({ reason: 'foreign-session' })
    expect(await sources.sessionTarget(env, sid('s-neu'), vite)).toEqual({ reason: 'no-prototype' })
    expect(await sources.sessionTarget(env, sid('s-neu'), ohneQuelle)).toEqual({ reason: 'no-prototype' })
    expect(await sources.sessionTarget(env, sid('s-neu'), kaputt)).toEqual({ reason: 'no-prototype' })
    // Ohne Wahl zählen nur lesbare Prototypen mit Quelle: hier genau einer.
    expect(await sources.sessionTarget(env, sid('s-neu'))).toMatchObject({ prototypeId: kunden })
  })

  it('ohne zugeordneten Prototyp gibt es kein Ziel', async () => {
    const sources = sourcesWith({ [datei]: 's-b' })
    expect(await sources.sessionTarget(env, sid('s-neu'))).toEqual({ reason: 'no-prototype' })
    expect(await sources.sessionTarget(env, sid('s-fremd'))).toEqual({ reason: 'no-prototype' })
  })
})
