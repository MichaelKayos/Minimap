import { describe, expect, it, vi } from 'vitest'
import {
  chosenLinkFor,
  createDesignSystemWorktrees,
  defaultLinkFor,
  findDesignSystemRecord
} from '@src/main/studio/design-system-links'
import { ideaGuidanceHash } from '@src/main/studio-assistants'
import type { AbsolutePath } from '@src/shared/brands'
import { designSystemPrototype } from '@src/shared/studio/design-system-link'
import { prototypeText, type Prototype } from '@src/shared/studio/prototype-file'
import { memoryFiles } from '@tests/fakes/memory-files'

const env = '/projekt' as AbsolutePath
const kunden = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const prototypes = '.minimap/studio/prototypes'
const settings = (fields: object) => JSON.stringify({ schema_version: 1, ...fields })
const system = (id: string) => ({ [`.minimap/studio/design-systems/${id}/DESIGN.md`]: '---\nname: x\n---\n' })
const at = '2026-12-18T09:00:00Z'
const file = (prototype: Prototype) => ({ [`${prototypes}/${prototype.id}.json`]: prototypeText(prototype)! })
const record = (id: string, designSystem: string) =>
  file(designSystemPrototype({ id, name: id, createdAt: at }, designSystem))

describe('Standard für neue Prototypen (design-systems/04, D11, D28)', () => {
  const withDefault = memoryFiles({
    '.minimap/studio/design-systems.json': settings({ default: kunden }),
    ...system(kunden)
  })

  it('ein neuer Prototyp ohne Quelle bekommt den Standard, ohne Hash', async () => {
    expect(await defaultLinkFor(withDefault, env, null)).toEqual({ id: kunden, guidanceHash: null })
  })

  it('eine vorhandene Datei, als Prototyp geöffnet, bleibt ohne Designsystem (D37)', async () => {
    expect(await defaultLinkFor(withDefault, env, { kind: 'file', path: 'a/clickdummy.html' })).toBeUndefined()
    expect(await defaultLinkFor(withDefault, env, { kind: 'file', path: 'docs/entwurf.html' })).toBeUndefined()
  })

  it('eine Dev-URL bleibt ohne Designsystem, nie still der Standard', async () => {
    const source = { kind: 'url' as const, origin: 'http://localhost:5173', route: '/' }
    expect(await defaultLinkFor(withDefault, env, source)).toBeUndefined()
  })

  it('ohne Standard, ohne Datei oder mit fehlendem Ordner keine Verknüpfung', async () => {
    const source = null
    expect(await defaultLinkFor(memoryFiles({}), env, source)).toBeUndefined()
    const unset = memoryFiles({ '.minimap/studio/design-systems.json': settings({ default: null }), ...system(kunden) })
    expect(await defaultLinkFor(unset, env, source)).toBeUndefined()
    const gone = memoryFiles({
      '.minimap/studio/design-systems.json': settings({ default: marketing }),
      ...system(kunden)
    })
    expect(await defaultLinkFor(gone, env, source)).toBeUndefined()
    const broken = memoryFiles({ '.minimap/studio/design-systems.json': '{ kaputt', ...system(kunden) })
    expect(await defaultLinkFor(broken, env, source)).toBeUndefined()
  })
})

describe('Verknüpfung einer Fassung der Ideation (design-systems/11, D19, D28)', () => {
  const files = memoryFiles({
    '.minimap/studio/design-systems.json': settings({ default: kunden }),
    ...system(kunden),
    ...system(marketing)
  })
  const source = { kind: 'file' as const, path: '.minimap/studio/ideas/x/index.html' }

  it('mit der Wahl verknüpft, ohne Hash, auch wenn sie nicht der Standard ist', async () => {
    expect(await chosenLinkFor(files, env, source, marketing, ideaGuidanceHash)).toEqual({
      link: { id: marketing, guidanceHash: null }
    })
  })

  it('eine Fassung, mit dem Designsystem erzeugt, trägt den Hash von damals und steht auf aktuell (D38)', async () => {
    const idea = '1cbd9d1c-d96d-4c8f-a691-44cc6fb8b962'
    const path = `.minimap/studio/ideas/${idea}/index.html`
    const version = { id: idea, idea: 'Liste', createdAt: at, path, designSystem: marketing }
    const withIdea = memoryFiles({
      ...system(marketing),
      [path]: '<html></html>',
      [`.minimap/studio/ideas/${idea}/version.json`]: JSON.stringify({ version, digest: 'd', guidanceHash: 'h1' })
    })
    const link = await chosenLinkFor(withIdea, env, { kind: 'file', path }, marketing, ideaGuidanceHash)
    expect(link).toEqual({ link: { id: marketing, guidanceHash: 'h1' } })
  })

  it('„Keins“ bleibt ohne Verknüpfung, nie still der Standard', async () => {
    expect(await chosenLinkFor(files, env, source, null, ideaGuidanceHash)).toEqual({})
  })

  it('ein gewähltes Designsystem, das es nicht gibt, ergibt missing; eine Dev-URL bleibt ohne', async () => {
    expect(await chosenLinkFor(files, env, source, 'ds-01m9kz00000000000a', ideaGuidanceHash)).toEqual({
      reason: 'missing'
    })
    const url = { kind: 'url' as const, origin: 'http://localhost:5173', route: '/' }
    expect(await chosenLinkFor(files, env, url, marketing, ideaGuidanceHash)).toEqual({})
  })
})

describe('Datei und Worktree eines Designsystems (D9, D22, S12)', () => {
  const files = memoryFiles({
    ...file({
      id: 'pr-01m9kf00000000000a',
      name: 'Liste',
      createdAt: at,
      source: null,
      designSystem: { id: kunden, guidanceHash: null }
    }),
    ...record('pr-01m9kf00000000000b', kunden),
    ...record('pr-01m9kf00000000000c', marketing),
    [`${prototypes}/pr-01m9kf00000000000d.json`]: '<<<<<<< HEAD\n{}\n>>>>>>> x\n'
  })

  it('findet die Datei des Designsystems, nicht die eines verknüpften Prototyps', async () => {
    expect((await findDesignSystemRecord(files, env, kunden))?.id).toBe('pr-01m9kf00000000000b')
    expect((await findDesignSystemRecord(files, env, marketing))?.id).toBe('pr-01m9kf00000000000c')
    expect(await findDesignSystemRecord(files, env, 'ds-01m9ka00000000000z')).toBeUndefined()
    expect(await findDesignSystemRecord(memoryFiles({}), env, kunden)).toBeUndefined()
  })

  it('der Worktree ist der Arbeitsordner der Session, die der Datei des Designsystems zugeordnet ist', async () => {
    const fileRoot = vi.fn(async (_environment: AbsolutePath, prototype: string | undefined) =>
      prototype === 'pr-01m9kf00000000000b'
        ? { root: '/projekt-wt/kunden', where: 'session' as const }
        : { root: env, where: 'window' as const }
    )
    const worktreeOf = createDesignSystemWorktrees({ files, sources: { fileRoot } })
    expect(await worktreeOf(env, kunden)).toBe('/projekt-wt/kunden')
    expect(fileRoot).toHaveBeenCalledWith(env, 'pr-01m9kf00000000000b')
    // Ohne Session oder ohne Worktree gilt der Ordner des Fensters: kein Worktree.
    expect(await worktreeOf(env, marketing)).toBeUndefined()
    // Ohne Datei fragt niemand nach einer Session.
    fileRoot.mockClear()
    expect(await worktreeOf(env, 'ds-01m9ka00000000000z')).toBeUndefined()
    expect(fileRoot).not.toHaveBeenCalled()
  })
})
