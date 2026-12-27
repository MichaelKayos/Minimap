import { jsonSessionChoices } from '@src/main/adapters/app-data/session-choices'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  forgetChoices,
  rememberChoices,
  rememberedChoices,
  startChoices,
  toChoices
} from '@src/main/sessions/new-session-choices'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { SessionChoices } from '@src/main/ports/session-choices'

let folder: string
let file: string
let data: SessionChoices
let environment: AbsolutePath

beforeEach(() => {
  // Wie in der App ein echter Pfad: Unter Windows nennt tmpdir() oft eine 8.3-Kurzform.
  folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-choices-')))
  file = join(folder, 'new-session.json')
  data = jsonSessionChoices(createAppData((name) => join(folder, name)))
  environment = absolutePath(join(folder, 'projekt'))
  mkdirSync(join(environment, 'app'), { recursive: true })
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

const stored = () => JSON.parse(readFileSync(file, 'utf8'))

describe('toChoices', () => {
  it('übernimmt nur, was der Dialog anbietet', () => {
    expect(toChoices({ folder: 'app', model: 'gpt', effort: 'max', profile: 'yolo', name: 'x' })).toEqual({
      folder: 'app',
      model: undefined,
      effort: 'max'
    })
  })

  it('nimmt für Unbrauchbares die Umgebung und „Standard“', () => {
    expect(toChoices(undefined)).toEqual({ folder: '', model: undefined, effort: undefined })
    expect(toChoices({ folder: 3 }).folder).toBe('')
  })

  it('übernimmt providerId und Profil und bleibt für alte Einträge ohne diese Felder rückwärtskompatibel', () => {
    expect(toChoices({ folder: 'app', providerId: 'gemini', profile: 'read-only' })).toEqual({
      folder: 'app',
      providerId: 'gemini',
      profile: 'read-only'
    })
    expect(toChoices({ folder: 'app', providerId: 'ungueltig', profile: 'falsch' })).toEqual({ folder: 'app' })
    expect(toChoices({ folder: 'app', model: 'sonnet' })).toEqual({ folder: 'app', model: 'sonnet' })
  })

  it('liest die alten Wörter der CLIs als Profil (cli-aufrufe/31)', () => {
    expect(toChoices({ folder: '', permissionMode: 'manual' }).profile).toBe('approval')
    expect(toChoices({ folder: '', permissionMode: 'acceptEdits' }).profile).toBe('workspace')
    expect(toChoices({ folder: '', permissionMode: 'plan' }).profile).toBe('read-only')
    expect(toChoices({ folder: '', providerId: 'gemini', mode: 'accept-edits' }).profile).toBe('workspace')
    expect(toChoices({ folder: '', providerId: 'gemini', mode: 'plan', permissionMode: 'manual' }).profile).toBe(
      'read-only'
    )
    // Claudes `auto` und `dontAsk` haben kein Profil: „Standard“.
    expect(toChoices({ folder: '', permissionMode: 'auto' }).profile).toBeUndefined()
    expect(toChoices({ folder: '', permissionMode: 'dontAsk' }).profile).toBeUndefined()
  })

  it('lässt full für den einen Start stehen; nur das Merken übergeht es', () => {
    expect(toChoices({ folder: '', profile: 'full' }).profile).toBe('full')
    expect(toChoices({ folder: '', providerId: 'gemini', profile: 'full' }).profile).toBe('full')
  })

  it('nimmt nur ein Profil, das der Start des Anbieters anbietet', () => {
    expect(toChoices({ folder: '', providerId: 'gemini', profile: 'approval' }).profile).toBeUndefined()
    expect(toChoices({ folder: '', profile: 'approval' }).profile).toBe('approval')
  })
})

describe('rememberedChoices', () => {
  it('steht ohne gemerkten Eintrag überall auf „Standard“', () => {
    expect(rememberedChoices(data, environment)).toEqual({ folder: '', model: undefined, effort: undefined })
  })

  it('übergeht full auch beim Lesen, alt wie neu, weil sich die Datei von Hand ändern lässt', () => {
    for (const entry of [
      { permissionMode: 'bypassPermissions' },
      { providerId: 'gemini', mode: 'auto' },
      { profile: 'full' }
    ]) {
      writeFileSync(file, JSON.stringify({ [environment]: { folder: 'app', model: 'opus', ...entry } }))
      expect(rememberedChoices(data, environment).profile).toBeUndefined()
    }
  })
})

describe('rememberChoices', () => {
  it('merkt sich die Wahl je Umgebung und lässt andere stehen', () => {
    rememberChoices(data, absolutePath('/anderes'), { folder: '', model: 'haiku' })
    rememberChoices(data, environment, { folder: 'app', model: 'opus', effort: 'high', profile: 'read-only' })

    expect(stored()).toEqual({
      version: 1,
      '/anderes': { folder: '', model: 'haiku' },
      [environment]: { folder: 'app', model: 'opus', effort: 'high', profile: 'read-only' }
    })
  })

  it('schreibt einen alten Eintrag mit dem Profil statt des Worts', () => {
    writeFileSync(file, JSON.stringify({ [environment]: { folder: '', permissionMode: 'acceptEdits' } }))
    rememberChoices(data, environment, { ...rememberedChoices(data, environment), model: 'opus' })

    expect(stored()[environment]).toEqual({ folder: '', model: 'opus', profile: 'workspace' })
  })

  it('behält bei full das Profil von vorher', () => {
    // Sonst fiele der Schnellstart auf „Standard“ zurück.
    rememberChoices(data, environment, { folder: '', profile: 'workspace' })
    rememberChoices(data, environment, { folder: 'app', profile: 'full' })

    expect(rememberedChoices(data, environment)).toMatchObject({ folder: 'app', profile: 'workspace' })
  })

  it('merkt sich bei full ohne Vorgänger „Standard“, auch bei Gemini', () => {
    rememberChoices(data, environment, { folder: '', providerId: 'gemini', profile: 'full' })

    expect(stored()[environment].profile).toBeUndefined()
  })

  it('nimmt beim Wechsel zu Gemini kein Profil mit, das agy nicht anbietet', () => {
    rememberChoices(data, environment, { folder: '', profile: 'approval' })
    rememberChoices(data, environment, { folder: '', providerId: 'gemini', profile: 'full' })

    expect(stored()[environment].profile).toBeUndefined()
  })
})

describe('rememberedChoices: kaputte Datei', () => {
  it('gibt für kaputten Inhalt überall „Standard“', () => {
    for (const content of [
      '{ kein json',
      '[1]',
      '{"%E": 5}'.replace('%E', environment.replace(/\\/g, '\\\\')),
      'null'
    ]) {
      writeFileSync(file, content)
      expect(rememberedChoices(data, environment)).toEqual(toChoices(undefined))
    }
  })

  it('nimmt von einem Eintrag mit falschen Typen nur die brauchbaren Felder', () => {
    writeFileSync(
      file,
      JSON.stringify({ [environment]: { folder: 4, model: 'opus', effort: ['max'], profile: 'read-only' } })
    )
    expect(rememberedChoices(data, environment)).toEqual({
      folder: '',
      model: 'opus',
      effort: undefined,
      profile: 'read-only'
    })
  })
})

describe('forgetChoices', () => {
  it('vergisst die Wahl dieser Umgebung und lässt andere stehen', () => {
    rememberChoices(data, absolutePath('/anderes'), { folder: '', model: 'haiku' })
    rememberChoices(data, environment, { folder: 'app', model: 'opus' })
    forgetChoices(data, environment)
    expect(stored()).toEqual({ version: 1, '/anderes': { folder: '', model: 'haiku' } })
    expect(rememberedChoices(data, environment)).toEqual(toChoices(undefined))
  })
})

describe('startChoices', () => {
  it('beginnt mit dem gemerkten Startordner, wenn es ihn gibt', async () => {
    rememberChoices(data, environment, { folder: 'app', model: 'sonnet' })

    expect(await startChoices(data, environmentFiles, environment)).toMatchObject({ folder: 'app', model: 'sonnet' })
  })

  it('nimmt die Umgebung, wenn der gemerkte Startordner fehlt', async () => {
    rememberChoices(data, environment, { folder: 'weg', model: 'sonnet' })

    expect(await startChoices(data, environmentFiles, environment)).toMatchObject({ folder: '', model: 'sonnet' })
  })
})
