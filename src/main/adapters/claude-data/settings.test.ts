import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defaultsFrom, type SettingsPlaces, type Variables } from './settings'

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

describe('defaultsFrom: Quellen und Reihenfolge', () => {
  it('kennt ohne Dateien und Variablen keinen Wert', () => {
    expect(defaults()).toEqual({ model: undefined, effort: undefined, permissionMode: undefined })
  })

  it('nimmt die höchste Datei: Firma, lokal, Projekt, Benutzer', () => {
    user({ model: 'benutzer' })
    expect(defaults().model).toBe('benutzer')
    project({ model: 'projekt' })
    expect(defaults().model).toBe('projekt')
    local({ model: 'lokal' })
    expect(defaults().model).toBe('lokal')
    managed({ model: 'firma' })
    expect(defaults().model).toBe('firma')
  })

  it('zählt einen leeren Text wie nicht gesetzt', () => {
    user({ model: 'benutzer' })
    project({ model: '' })

    expect(defaults().model).toBe('benutzer')
  })

  it('übergeht Dateien, die kein JSON enthalten', () => {
    user({ model: 'benutzer' })
    project('{ kaputt')

    expect(defaults().model).toBe('benutzer')
  })

  it('liest die Projektdatei nur im Startordner, nicht darüber', () => {
    write(join(repository, '.claude', 'settings.json'), { model: 'darüber' })

    expect(defaults().model).toBeUndefined()
  })

  it('nimmt ANTHROPIC_MODEL vor jeder Datei und ANTHROPIC_DEFAULT_MODEL nach allen', () => {
    expect(defaults({ ANTHROPIC_DEFAULT_MODEL: 'rückfall' }).model).toBe('rückfall')
    user({ model: 'benutzer' })
    expect(defaults({ ANTHROPIC_DEFAULT_MODEL: 'rückfall' }).model).toBe('benutzer')
    expect(defaults({ ANTHROPIC_MODEL: 'variable' }).model).toBe('variable')
  })

  it('lässt einen Eintrag unter „env“ den Wert aus der Shell ersetzen', () => {
    user({ env: { ANTHROPIC_MODEL: 'aus-env' } })

    expect(defaults({ ANTHROPIC_MODEL: 'aus-shell' }).model).toBe('aus-env')
  })

  it('liest den Benutzerordner aus CLAUDE_CONFIG_DIR, wenn die Shell ihn nennt', () => {
    const elsewhere = join(root, 'anderswo')
    write(join(elsewhere, 'settings.json'), { model: 'anderswo' })
    user({ model: 'benutzer' })

    expect(defaults({ CLAUDE_CONFIG_DIR: elsewhere }).model).toBe('anderswo')
  })
})

describe('defaultsFrom: Vorgaben der Firma', () => {
  it('nimmt die vom Server geholten Vorgaben statt der Dateien', () => {
    managed({ model: 'datei', permissions: { defaultMode: 'plan' } })
    remote({ model: 'server' })

    expect(defaults()).toMatchObject({ model: 'server', permissionMode: undefined })
  })

  it('lässt spätere Ergänzungen frühere ersetzen, in der Reihenfolge der Namen', () => {
    managed({ model: 'basis' })
    dropIn('20-b.json', { model: 'zwanzig' })
    dropIn('10-a.json', { model: 'zehn' })

    expect(defaults().model).toBe('zwanzig')
  })

  it('übergeht versteckte Ergänzungen und andere Dateien', () => {
    managed({ model: 'basis' })
    dropIn('.versteckt.json', { model: 'versteckt' })
    dropIn('notiz.txt', '{"model":"text"}')

    expect(defaults().model).toBe('basis')
  })

  it('führt env, permissions und modelSettings Schlüssel für Schlüssel zusammen', () => {
    managed({ env: { ANTHROPIC_MODEL: 'aus-basis' }, permissions: { defaultMode: 'plan' } })
    dropIn('10.json', { env: { CLAUDE_CODE_EFFORT_LEVEL: 'low' }, permissions: { allow: [] } })

    expect(defaults()).toEqual({ model: 'aus-basis', effort: 'low', permissionMode: 'plan' })
  })
})

describe('defaultsFrom: lokale Datei', () => {
  it('liest sie an der Wurzel des Repositorys und lässt sie vor der im Startordner gelten', () => {
    local({ model: 'start' })
    expect(defaults().model).toBe('start')
    local({ model: 'wurzel' }, repository)
    expect(defaults().model).toBe('wurzel')
  })

  it('liest nur den Startordner, wenn die Plattform die Wurzel nicht kennt', () => {
    places.atRepositoryRoot = false
    local({ model: 'wurzel' }, repository)

    expect(defaults().model).toBeUndefined()
  })

  it('liest nur den Startordner, wenn die Wurzel der Benutzerordner ist', () => {
    places.home = repository
    local({ model: 'wurzel' }, repository)

    expect(defaults().model).toBeUndefined()
  })

  it('nimmt im Worktree die Wurzel des Haupt-Checkouts', () => {
    const worktree = join(root, 'worktree')
    start = join(worktree, 'app')
    mkdirSync(start, { recursive: true })
    write(join(worktree, '.git'), `gitdir: ${join(repository, '.git', 'worktrees', 'wt')}\n`)
    local({ model: 'haupt' }, repository)

    expect(defaults().model).toBe('haupt')
  })

  it.each([
    ['ohne gitdir', 'kein Verweis\n'],
    ['mit gitdir außerhalb eines Worktrees', 'gitdir: ../anderswo/.git\n']
  ])('nimmt bei einer .git-Datei %s deren Ordner als Wurzel', (_name, content) => {
    const submodule = join(root, 'modul')
    start = join(submodule, 'app')
    mkdirSync(start, { recursive: true })
    write(join(submodule, '.git'), content)
    local({ model: 'modul' }, submodule)

    expect(defaults().model).toBe('modul')
  })
})

describe('defaultsFrom: Effort', () => {
  it('lässt CLAUDE_CODE_EFFORT_LEVEL allen Dateien vorgehen', () => {
    managed({ effortLevel: 'low' })

    expect(defaults({ CLAUDE_CODE_EFFORT_LEVEL: 'HIGH' }).effort).toBe('high')
  })

  it.each(['auto', 'unset'])('kennt bei CLAUDE_CODE_EFFORT_LEVEL=%s keinen Wert', (level) => {
    managed({ effortLevel: 'low' })

    expect(defaults({ CLAUDE_CODE_EFFORT_LEVEL: level }).effort).toBeUndefined()
  })

  it('nimmt max nur aus der Variablen, nicht aus einer Datei', () => {
    project({ effortLevel: 'max' })
    expect(defaults().effort).toBeUndefined()
    expect(defaults({ CLAUDE_CODE_EFFORT_LEVEL: 'max' }).effort).toBe('max')
  })

  it('nimmt den Eintrag für das Model vor dem allgemeinen', () => {
    project({
      model: 'opus',
      effortLevel: 'low',
      modelSettings: { 'claude-opus-5-5': { effortLevel: 'high' } }
    })

    expect(defaults().effort).toBe('high')
  })

  it('erkennt das Model unter Alias, mit „[1m]“, Datum und eigener Zuordnung', () => {
    project({ modelSettings: { 'Claude-Sonnet-5-5-20261101[1m]': { effortLevel: 'medium' } } })
    expect(defaults({}, 'sonnet').effort).toBe('medium')

    project({ modelSettings: { 'mein-haiku': { effortLevel: 'low' } } })
    expect(defaults({ ANTHROPIC_DEFAULT_HAIKU_MODEL: 'mein-haiku' }, 'haiku').effort).toBe('low')
  })

  it('richtet sich nach der Wahl im Dialog statt nach dem Standard-Model', () => {
    project({
      model: 'opus',
      modelSettings: { opus: { effortLevel: 'high' }, haiku: { effortLevel: 'low' } }
    })

    expect(defaults({}, 'haiku').effort).toBe('low')
  })

  it('kennt ohne Model keinen Wert, sobald eine Datei Einträge je Model hat', () => {
    project({ effortLevel: 'low', modelSettings: { opus: { effortLevel: 'high' } } })

    expect(defaults().effort).toBeUndefined()
  })

  it('nimmt effortLevel des Benutzers nur für Opus 5, Fable 5.1 und ältere', () => {
    user({ effortLevel: 'low' })

    expect(defaults({ ANTHROPIC_MODEL: 'claude-opus-5' }).effort).toBe('low')
    expect(defaults({ ANTHROPIC_MODEL: 'claude-fable-5-1' }).effort).toBe('low')
    expect(defaults({ ANTHROPIC_MODEL: 'claude-opus-5-5' }).effort).toBeUndefined()
    // Für ein unbekanntes Model steht es nicht fest.
    expect(defaults({ ANTHROPIC_MODEL: 'etwas' }).effort).toBeUndefined()
  })

  it('nimmt effortLevel aus dem Projekt für jedes Model', () => {
    project({ effortLevel: 'low' })

    expect(defaults({ ANTHROPIC_MODEL: 'claude-opus-5-5' }).effort).toBe('low')
  })
})

describe('defaultsFrom: Berechtigungsmodus', () => {
  it('liest „default“ als „manual“ und übergeht Unbekanntes', () => {
    user({ permissions: { defaultMode: 'default' } })
    expect(defaults().permissionMode).toBe('manual')

    project({ permissions: { defaultMode: 'yolo' } })
    expect(defaults().permissionMode).toBe('manual')
  })

  it.each(['auto', 'bypassPermissions'])('lässt ein Projekt sich %s nicht selbst geben', (mode) => {
    user({ permissions: { defaultMode: 'plan' } })
    project({ permissions: { defaultMode: mode } })
    local({ permissions: { defaultMode: mode } })

    expect(defaults().permissionMode).toBe('plan')
  })

  it.each([
    ['auto', 'disableAutoMode'],
    ['bypassPermissions', 'disableBypassPermissionsMode']
  ])('kennt %s nicht mehr, wenn eine Datei %s setzt', (mode, key) => {
    user({ permissions: { defaultMode: mode } })
    expect(defaults().permissionMode).toBe(mode)

    project({ permissions: { [key]: 'disable' } })
    expect(defaults().permissionMode).toBeUndefined()

    project({ [key]: 'disable' })
    expect(defaults().permissionMode).toBeUndefined()
  })
})
