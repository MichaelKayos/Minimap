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
