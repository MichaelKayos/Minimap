import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  defaultsFrom,
  type SettingsPlaces,
  type Variables
} from '../../../../../src/main/adapters/claude-data/settings'

let root: string
let places: SettingsPlaces
/** Der Startordner der Session, mitten in einem Repository. */
let start: string
let repository: string

function write(path: string, content: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content))
}

const user = (content: unknown) => write(join(places.userFolder, 'settings.json'), content)
const project = (content: unknown) => write(join(start, '.claude', 'settings.json'), content)
const local = (content: unknown, folder = start) => write(join(folder, '.claude', 'settings.local.json'), content)
const managed = (content: unknown) => write(join(places.managedFolder, 'managed-settings.json'), content)
const dropIn = (name: string, content: unknown) =>
  write(join(places.managedFolder, 'managed-settings.d', name), content)
const remote = (content: unknown) => write(join(places.userFolder, 'remote-settings.json'), content)

const defaults = (shell: Variables = {}, chosenModel?: Parameters<typeof defaultsFrom>[3]) =>
  defaultsFrom(start, places, shell, chosenModel)

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-settings-'))
  places = {
    userFolder: join(root, 'home', '.claude'),
    managedFolder: join(root, 'managed'),
    home: join(root, 'home'),
    atRepositoryRoot: true
  }
  repository = join(root, 'repo')
  start = join(repository, 'pakete', 'app')
  mkdirSync(join(repository, '.git'), { recursive: true })
  mkdirSync(start, { recursive: true })
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('defaultsFrom: Quellen und Reihenfolge', async () => {
  it('kennt ohne Dateien und Variablen keinen Wert', async () => {
    expect(await defaults()).toEqual({ model: undefined, effort: undefined, permissionMode: undefined })
  })

  it('nimmt die höchste Datei: Firma, lokal, Projekt, Benutzer', async () => {
    user({ model: 'benutzer' })
    expect((await defaults()).model).toBe('benutzer')
    project({ model: 'projekt' })
    expect((await defaults()).model).toBe('projekt')
    local({ model: 'lokal' })
    expect((await defaults()).model).toBe('lokal')
    managed({ model: 'firma' })
    expect((await defaults()).model).toBe('firma')
  })

  it('zählt einen leeren Text wie nicht gesetzt', async () => {
    user({ model: 'benutzer' })
    project({ model: '' })

    expect((await defaults()).model).toBe('benutzer')
  })

  it('übergeht Dateien, die kein JSON enthalten', async () => {
    user({ model: 'benutzer' })
    project('{ kaputt')

    expect((await defaults()).model).toBe('benutzer')
  })

  it('liest die Projektdatei nur im Startordner, nicht darüber', async () => {
    write(join(repository, '.claude', 'settings.json'), { model: 'darüber' })

    expect((await defaults()).model).toBeUndefined()
  })

  it('nimmt ANTHROPIC_MODEL vor jeder Datei und ANTHROPIC_DEFAULT_MODEL nach allen', async () => {
    expect((await defaults({ ANTHROPIC_DEFAULT_MODEL: 'rückfall' })).model).toBe('rückfall')
    user({ model: 'benutzer' })
    expect((await defaults({ ANTHROPIC_DEFAULT_MODEL: 'rückfall' })).model).toBe('benutzer')
    expect((await defaults({ ANTHROPIC_MODEL: 'variable' })).model).toBe('variable')
  })

  it('lässt einen Eintrag unter „env“ den Wert aus der Shell ersetzen', async () => {
    user({ env: { ANTHROPIC_MODEL: 'aus-env' } })

    expect((await defaults({ ANTHROPIC_MODEL: 'aus-shell' })).model).toBe('aus-env')
  })

  it('liest den Benutzerordner aus CLAUDE_CONFIG_DIR, wenn die Shell ihn nennt', async () => {
    const elsewhere = join(root, 'anderswo')
    write(join(elsewhere, 'settings.json'), { model: 'anderswo' })
    user({ model: 'benutzer' })

    expect((await defaults({ CLAUDE_CONFIG_DIR: elsewhere })).model).toBe('anderswo')
  })
})

describe('defaultsFrom: Vorgaben der Firma', async () => {
  it('nimmt die vom Server geholten Vorgaben statt der Dateien', async () => {
    managed({ model: 'datei', permissions: { defaultMode: 'plan' } })
    remote({ model: 'server' })

    expect(await defaults()).toMatchObject({ model: 'server', permissionMode: undefined })
  })

  it('lässt spätere Ergänzungen frühere ersetzen, in der Reihenfolge der Namen', async () => {
    managed({ model: 'basis' })
    dropIn('20-b.json', { model: 'zwanzig' })
    dropIn('10-a.json', { model: 'zehn' })

    expect((await defaults()).model).toBe('zwanzig')
  })

  it('übergeht versteckte Ergänzungen und andere Dateien', async () => {
    managed({ model: 'basis' })
    dropIn('.versteckt.json', { model: 'versteckt' })
    dropIn('notiz.txt', '{"model":"text"}')

    expect((await defaults()).model).toBe('basis')
  })

  it('führt env, permissions und modelSettings Schlüssel für Schlüssel zusammen', async () => {
    managed({ env: { ANTHROPIC_MODEL: 'aus-basis' }, permissions: { defaultMode: 'plan' } })
    dropIn('10.json', { env: { CLAUDE_CODE_EFFORT_LEVEL: 'low' }, permissions: { allow: [] } })

    expect(await defaults()).toEqual({ model: 'aus-basis', effort: 'low', permissionMode: 'plan' })
  })
})

describe('defaultsFrom: lokale Datei', async () => {
  it('liest sie an der Wurzel des Repositorys und lässt sie vor der im Startordner gelten', async () => {
    local({ model: 'start' })
    expect((await defaults()).model).toBe('start')
    local({ model: 'wurzel' }, repository)
    expect((await defaults()).model).toBe('wurzel')
  })

  it('liest nur den Startordner, wenn die Plattform die Wurzel nicht kennt', async () => {
    places.atRepositoryRoot = false
    local({ model: 'wurzel' }, repository)

    expect((await defaults()).model).toBeUndefined()
  })

  it('liest nur den Startordner, wenn die Wurzel der Benutzerordner ist', async () => {
    places.home = repository
    local({ model: 'wurzel' }, repository)

    expect((await defaults()).model).toBeUndefined()
  })

  it('nimmt im Worktree die Wurzel des Haupt-Checkouts', async () => {
    const worktree = join(root, 'worktree')
    start = join(worktree, 'app')
    mkdirSync(start, { recursive: true })
    write(join(worktree, '.git'), `gitdir: ${join(repository, '.git', 'worktrees', 'wt')}\n`)
    local({ model: 'haupt' }, repository)

    expect((await defaults()).model).toBe('haupt')
  })

  it.each([
    ['ohne gitdir', 'kein Verweis\n'],
    ['mit gitdir außerhalb eines Worktrees', 'gitdir: ../anderswo/.git\n']
  ])('nimmt bei einer .git-Datei %s deren Ordner als Wurzel', async (_name, content) => {
    const submodule = join(root, 'modul')
    start = join(submodule, 'app')
    mkdirSync(start, { recursive: true })
    write(join(submodule, '.git'), content)
    local({ model: 'modul' }, submodule)

    expect((await defaults()).model).toBe('modul')
  })
})

describe('defaultsFrom: Effort', async () => {
  it('lässt CLAUDE_CODE_EFFORT_LEVEL allen Dateien vorgehen', async () => {
    managed({ effortLevel: 'low' })

    expect((await defaults({ CLAUDE_CODE_EFFORT_LEVEL: 'HIGH' })).effort).toBe('high')
  })

  it.each(['auto', 'unset'])('kennt bei CLAUDE_CODE_EFFORT_LEVEL=%s keinen Wert', async (level) => {
    managed({ effortLevel: 'low' })

    expect((await defaults({ CLAUDE_CODE_EFFORT_LEVEL: level })).effort).toBeUndefined()
  })

  it('nimmt max nur aus der Variablen, nicht aus einer Datei', async () => {
    project({ effortLevel: 'max' })
    expect((await defaults()).effort).toBeUndefined()
    expect((await defaults({ CLAUDE_CODE_EFFORT_LEVEL: 'max' })).effort).toBe('max')
  })

  it('nimmt den Eintrag für das Model vor dem allgemeinen', async () => {
    project({
      model: 'opus',
      effortLevel: 'low',
      modelSettings: { 'claude-opus-5-5': { effortLevel: 'high' } }
    })

    expect((await defaults()).effort).toBe('high')
  })

  it('erkennt das Model unter Alias, mit „[1m]“, Datum und eigener Zuordnung', async () => {
    project({ modelSettings: { 'Claude-Sonnet-5-5-20261101[1m]': { effortLevel: 'medium' } } })
    expect((await defaults({}, 'sonnet')).effort).toBe('medium')

    project({ modelSettings: { 'mein-haiku': { effortLevel: 'low' } } })
    expect((await defaults({ ANTHROPIC_DEFAULT_HAIKU_MODEL: 'mein-haiku' }, 'haiku')).effort).toBe('low')
  })

  it('richtet sich nach der Wahl im Dialog statt nach dem Standard-Model', async () => {
    project({
      model: 'opus',
      modelSettings: { opus: { effortLevel: 'high' }, haiku: { effortLevel: 'low' } }
    })

    expect((await defaults({}, 'haiku')).effort).toBe('low')
  })

  it('kennt ohne Model keinen Wert, sobald eine Datei Einträge je Model hat', async () => {
    project({ effortLevel: 'low', modelSettings: { opus: { effortLevel: 'high' } } })

    expect((await defaults()).effort).toBeUndefined()
  })

  it('nimmt effortLevel des Benutzers nur für Opus 5, Fable 5.1 und ältere', async () => {
    user({ effortLevel: 'low' })

    expect((await defaults({ ANTHROPIC_MODEL: 'claude-opus-5' })).effort).toBe('low')
    expect((await defaults({ ANTHROPIC_MODEL: 'claude-fable-5-1' })).effort).toBe('low')
    expect((await defaults({ ANTHROPIC_MODEL: 'claude-opus-5-5' })).effort).toBeUndefined()
    // Für ein unbekanntes Model steht es nicht fest.
    expect((await defaults({ ANTHROPIC_MODEL: 'etwas' })).effort).toBeUndefined()
  })

  it('nimmt effortLevel aus dem Projekt für jedes Model', async () => {
    project({ effortLevel: 'low' })

    expect((await defaults({ ANTHROPIC_MODEL: 'claude-opus-5-5' })).effort).toBe('low')
  })
})

describe('defaultsFrom: Berechtigungsmodus', async () => {
  it('liest „default“ als „manual“ und übergeht Unbekanntes', async () => {
    user({ permissions: { defaultMode: 'default' } })
    expect((await defaults()).permissionMode).toBe('manual')

    project({ permissions: { defaultMode: 'yolo' } })
    expect((await defaults()).permissionMode).toBe('manual')
  })

  it.each(['auto', 'bypassPermissions'])('lässt ein Projekt sich %s nicht selbst geben', async (mode) => {
    user({ permissions: { defaultMode: 'plan' } })
    project({ permissions: { defaultMode: mode } })
    local({ permissions: { defaultMode: mode } })

    expect((await defaults()).permissionMode).toBe('plan')
  })

  it.each([
    ['auto', 'disableAutoMode'],
    ['bypassPermissions', 'disableBypassPermissionsMode']
  ])('kennt %s nicht mehr, wenn eine Datei %s setzt', async (mode, key) => {
    user({ permissions: { defaultMode: mode } })
    expect((await defaults()).permissionMode).toBe(mode)

    project({ permissions: { [key]: 'disable' } })
    expect((await defaults()).permissionMode).toBeUndefined()

    project({ [key]: 'disable' })
    expect((await defaults()).permissionMode).toBeUndefined()
  })
})
