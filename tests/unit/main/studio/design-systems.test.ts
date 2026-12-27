import { readFileSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { readDesignText } from '@src/main/studio/design-system-text'
import { readDesignSettings, setDefaultDesignSystem } from '@src/main/studio/design-systems-default'
import { findUnsetDesignFiles } from '@src/main/studio/design-systems-discover'
import { readDesignSystems, writeTokens, type WorktreeOf } from '@src/main/studio/design-systems-read'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { TOKENS_HEADER } from '@src/shared/studio/design-tokens'

const fixtures = join(__dirname, '../../../../fixtures/design-systems')
const folder = '.minimap/studio/design-systems'
const settings = '.minimap/studio/design-systems.json'
const valid = 'ds-01m9ka00000000000a'
const second = 'ds-01m9ka00000000000b'

interface Case {
  default: string | null
  settingsProblem?: string
  systems: Record<string, unknown>[]
  unset: Record<string, unknown>[]
}

const noWorktree: WorktreeOf = async () => undefined
const cases = JSON.parse(readFileSync(join(fixtures, 'cases.json'), 'utf8')) as { results: Record<string, Case> }

describe('Ablage der Designsysteme (design-systems/03)', () => {
  let directory: string
  let env: AbsolutePath

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-design-systems-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(env)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const useCase = (name: string) => cp(join(fixtures, name), env, { recursive: true })
  const text = (entry: string): Promise<string> => readFile(join(env, entry), 'utf8')
  async function put(entry: string, content: string): Promise<void> {
    await mkdir(dirname(join(env, entry)), { recursive: true })
    await writeFile(join(env, entry), content)
  }
  const exists = (entry: string) =>
    stat(join(env, entry)).then(
      () => true,
      () => false
    )

  async function shown() {
    const read = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    const linked = new Set(read.systems.flatMap(({ linkedFile }) => (linkedFile ? [linkedFile] : [])))
    return {
      read,
      settings: await readDesignSettings(files, env),
      unset: await findUnsetDesignFiles(files, env, linked)
    }
  }

  it.each(Object.entries(cases.results))('liest den Fall %s wie in cases.json', async (name, expected) => {
    await useCase(name)
    const { read, settings: setting, unset } = await shown()
    expect(read.systems).toMatchObject(expected.systems)
    expect(read.systems).toHaveLength(expected.systems.length)
    for (const [index, system] of read.systems.entries()) {
      // Was cases.json nicht nennt, fehlt: kein Grund, keine Verknüpfung.
      for (const key of ['invalid', 'linkedFile', 'name'])
        if (!(key in expected.systems[index]!)) expect(system).not.toHaveProperty(key)
      expect(system.folder).toBe(`${folder}/${system.id}`)
    }
    expect(setting.default).toBe(expected.default)
    expect(setting.settingsProblem).toBe(expected.settingsProblem)
    expect(unset).toEqual(expected.unset)
  })

  it('liest jede DESIGN.md der Fixtures zu Wert oder Grund, nie zu einem Wurf', async () => {
    for (const name of Object.keys(cases.results)) await cp(join(fixtures, name), join(env, name), { recursive: true })
    const all = (await readdir(env, { recursive: true })).filter((path) => path.endsWith('DESIGN.md'))
    expect(all.length).toBeGreaterThan(5)
    for (const path of all) {
      const read = readDesignText(await text(path))
      expect('tokens' in read || 'reason' in read).toBe(true)
    }
  })

  it('erzeugt tokens.css, schreibt gleichen Text nicht neu und lässt bei ungültigen Tokens die letzte gute stehen', async () => {
    await useCase('valid')
    const tokensFile = `${folder}/${valid}/tokens.css`
    const first = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    expect(await writeTokens(files, env, first.tokens)).toBe(2)
    const good = await text(tokensFile)
    expect(good.startsWith(`${TOKENS_HEADER}\n:root {\n  --ds-color-base: #ffffff;\n`)).toBe(true)
    expect(good).toContain('  --ds-typography-body-font-family: Inter, system-ui, sans-serif;\n')

    // Das eigene Schreiben: ein zweites Lesen schreibt nichts.
    const again = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    expect(await writeTokens(files, env, again.tokens)).toBe(0)

    await put(`${folder}/${valid}/DESIGN.md`, '---\nname: Kundenportal\n---\nFarben vergessen.\n')
    const broken = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    expect(broken.systems[0]).toMatchObject({ id: valid, name: 'Kundenportal', invalid: 'missing-colors' })
    expect(broken.systems[0]).not.toHaveProperty('guidanceHash')
    await writeTokens(files, env, broken.tokens)
    expect(await text(tokensFile)).toBe(good)
  })

  it('ändert den guidance_hash mit Leitlinien und Komponenten, nicht mit Farben', async () => {
    await useCase('valid')
    const designFile = `${folder}/${valid}/DESIGN.md`
    const hashOf = async () =>
      (await readDesignSystems({ files, worktreeOf: noWorktree }, env)).systems[0]!.guidanceHash
    const before = await hashOf()
    expect(before).toMatch(/^[0-9a-f]{64}$/)
    const original = await text(designFile)
    await put(designFile, original.replace('"#ffffff"', '"#fefefe"'))
    expect(await hashOf()).toBe(before)
    await put(designFile, original.replace('Tabellen statt Karten.', 'Karten statt Tabellen.'))
    expect(await hashOf()).not.toBe(before)
  })

  it('setzt den Standard nur gegen den gelesenen Stand und überschreibt nie einen fremden', async () => {
    await useCase('valid')
    await rm(join(env, settings))
    const created = await setDefaultDesignSystem(files, env, valid, null)
    expect(created).toMatchObject({ ok: true })
    expect(await setDefaultDesignSystem(files, env, second, null)).toEqual({ reason: 'exists' })

    const read = await readDesignSettings(files, env)
    expect(read).toEqual({ default: valid, settingsVersion: 'version' in created ? created.version : '' })
    await put(settings, `{"schema_version":1,"default":"${second}","team":"fremd"}\n`)
    const foreign = await text(settings)
    expect(await setDefaultDesignSystem(files, env, valid, read.settingsVersion)).toEqual({ reason: 'changed' })
    expect(await text(settings)).toBe(foreign)

    const current = await readDesignSettings(files, env)
    expect(await setDefaultDesignSystem(files, env, valid, current.settingsVersion)).toMatchObject({ ok: true })
    expect(JSON.parse(await text(settings))).toEqual({ schema_version: 1, default: valid, team: 'fremd' })
  })

  it('setzt kein fehlendes Designsystem und schreibt nie in eine neuere Fassung', async () => {
    await useCase('newer')
    const read = await readDesignSettings(files, env)
    const before = await text(settings)
    expect(await setDefaultDesignSystem(files, env, 'ds-01m9kd00000000000a', read.settingsVersion)).toEqual({
      reason: 'newer-version'
    })
    expect(await setDefaultDesignSystem(files, env, 'ds-01m9kz00000000000a', read.settingsVersion)).toEqual({
      reason: 'gone'
    })
    expect(await text(settings)).toBe(before)
  })

  it('meldet eine abweichende DESIGN.md im Worktree mit Namen, Liste und Tokens bleiben beim Fenster (D22)', async () => {
    await useCase('valid')
    const worktree = absolutePath(join(directory, 'worktrees', 'hell-und-ruhig'))
    await cp(join(fixtures, 'valid'), worktree, { recursive: true })
    const worktreeOf: WorktreeOf = async (_environment, id) => (id === valid ? worktree : undefined)
    const same = await readDesignSystems({ files, worktreeOf }, env)
    expect(same.systems[0]).not.toHaveProperty('worktree')
    expect(same.watched).toContain(join(worktree, folder, valid, 'DESIGN.md'))

    const windowRead = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    const changedDesign = (await text(`${folder}/${valid}/DESIGN.md`))
      .replace('#ffffff', '#000000')
      .replace('Kundenportal', 'Dunkel')
    await writeFile(join(worktree, folder, valid, 'DESIGN.md'), changedDesign)
    const differs = await readDesignSystems({ files, worktreeOf }, env)
    expect(differs.systems[0]).toMatchObject({ id: valid, name: 'Kundenportal', worktree: 'hell-und-ruhig' })
    expect(differs.tokens).toEqual(windowRead.tokens)
    expect({ ...differs.systems[0], worktree: undefined }).toEqual({ ...windowRead.systems[0], worktree: undefined })
  })

  it('die tokens.css für die Musterseite im Worktree kommt aus dessen DESIGN.md, sonst aus dem Fenster (F12, D22)', async () => {
    await useCase('valid')
    const worktree = absolutePath(join(directory, 'worktrees', 'hell-und-ruhig'))
    const worktreeOf: WorktreeOf = async (_environment, id) => (id === valid ? worktree : undefined)
    const windowRead = await readDesignSystems({ files, worktreeOf: noWorktree }, env)
    expect(windowRead.worktreeTokens).toEqual([])
    const windowCss = windowRead.tokens.find(({ id }) => id === valid)!.text
    // Ohne DESIGN.md im Worktree: die Tokens des Fensters; die Musterseite dort wird beobachtet.
    const without = await readDesignSystems({ files, worktreeOf }, env)
    expect(without.worktreeTokens).toEqual([{ id: valid, text: windowCss }])
    expect(without.watched).toContain(join(worktree, folder, valid, 'preview.html'))
    await cp(join(fixtures, 'valid'), worktree, { recursive: true })
    const design = await text(`${folder}/${valid}/DESIGN.md`)
    await writeFile(join(worktree, folder, valid, 'DESIGN.md'), design.replace('#ffffff', '#000000'))
    const differs = await readDesignSystems({ files, worktreeOf }, env)
    const css = differs.worktreeTokens.find(({ id }) => id === valid)!.text
    expect(css).not.toBe(windowCss)
    expect(css).toContain('#000000')
    expect(differs.tokens).toEqual(windowRead.tokens)
    // Ungültige Tokens im Worktree: keine (D20), die letzte gute Datei bleibt.
    await writeFile(join(worktree, folder, valid, 'DESIGN.md'), 'kein Frontmatter')
    const invalid = await readDesignSystems({ files, worktreeOf }, env)
    expect(invalid.worktreeTokens.find(({ id }) => id === valid)).toBeUndefined()
  })

  it('ein Designsystem, das bisher nur im Worktree eine DESIGN.md hat, meldet den Worktree und bleibt „fehlt“ (D22)', async () => {
    await put(`${folder}/${valid}/preview.html`, '<html></html>')
    const worktree = absolutePath(join(directory, 'worktrees', 'neu-angelegt'))
    const worktreeOf: WorktreeOf = async (_environment, id) => (id === valid ? worktree : undefined)
    const before = await readDesignSystems({ files, worktreeOf }, env)
    expect(before.systems[0]).toMatchObject({ id: valid, invalid: 'missing-design' })
    expect(before.systems[0]).not.toHaveProperty('worktree')
    expect(before.watched).toEqual([
      join(worktree, folder, valid, 'DESIGN.md'),
      join(worktree, folder, valid, 'preview.html')
    ])

    await mkdir(join(worktree, folder, valid), { recursive: true })
    await writeFile(join(worktree, folder, valid, 'DESIGN.md'), '---\nname: Neu\n---\n')
    const after = await readDesignSystems({ files, worktreeOf }, env)
    expect(after.systems[0]).toMatchObject({ id: valid, invalid: 'missing-design', worktree: 'neu-angelegt' })
    expect(after.tokens).toEqual([])
    expect((await readDesignSystems({ files, worktreeOf: noWorktree }, env)).watched).toEqual([])
  })

  it('beobachtet die verknüpften Dateien an ihrem Ort und zählt sie nicht als nicht eingerichtet', async () => {
    await useCase('linked')
    const { read, unset } = await shown()
    // Auch die fehlende: Erscheint sie, gilt die Verknüpfung.
    expect(read.watched).toEqual([join(env, 'brand/DESIGN.md'), join(env, 'fehlt/DESIGN.md')])
    expect(unset.map(({ path }) => path)).toEqual(['DESIGN.md'])
  })

  it('sucht nicht eingerichtete DESIGN.md begrenzt, ohne versteckte Ordner, node_modules und Worktrees', async () => {
    const design = '---\nname: X\ncolors:\n  a: red\n---\n'
    for (const path of [
      'DESIGN.md',
      'docs/DESIGN.md',
      'docs/marke/DESIGN.md',
      'a/b/c/DESIGN.md',
      'node_modules/pkg/DESIGN.md',
      '.claude/worktrees/w/DESIGN.md',
      '.git/DESIGN.md',
      '.minimap/DESIGN.md'
    ])
      await put(path, design)
    await put('docs/kaputt/DESIGN.md', 'kein Frontmatter')
    expect(await findUnsetDesignFiles(files, env, new Set(['docs/DESIGN.md']))).toEqual([
      { path: 'DESIGN.md', name: 'X' },
      { path: 'docs/kaputt/DESIGN.md' },
      { path: 'docs/marke/DESIGN.md', name: 'X' }
    ])
    expect(await exists('a/b/c/DESIGN.md')).toBe(true)
  })
})
