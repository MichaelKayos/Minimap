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
import type { AppData } from '@src/main/ports/app-data'

let folder: string
let file: string
let data: AppData
let environment: AbsolutePath

beforeEach(() => {
  // Wie in der App ein echter Pfad: Unter Windows nennt tmpdir() oft eine 8.3-Kurzform.
  folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-choices-')))
  file = join(folder, 'new-session.json')
  data = createAppData((name) => join(folder, name))
  environment = absolutePath(join(folder, 'projekt'))
  mkdirSync(join(environment, 'app'), { recursive: true })
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

const stored = () => JSON.parse(readFileSync(file, 'utf8'))

describe('toChoices', () => {
  it('übernimmt nur, was der Dialog anbietet', () => {
    expect(toChoices({ folder: 'app', model: 'gpt', effort: 'max', permissionMode: 'yolo', name: 'x' })).toEqual({
      folder: 'app',
      model: undefined,
      effort: 'max',
      permissionMode: undefined
    })
  })

  it('nimmt für Unbrauchbares die Umgebung und „Standard“', () => {
    expect(toChoices(undefined)).toEqual({ folder: '', model: undefined, effort: undefined, permissionMode: undefined })
    expect(toChoices({ folder: 3 }).folder).toBe('')
  })

  it('übernimmt providerId und mode und bleibt für alte Einträge ohne diese Felder rückwärtskompatibel', () => {
    expect(toChoices({ folder: 'app', providerId: 'gemini', mode: 'plan' })).toEqual({
      folder: 'app',
      providerId: 'gemini',
      model: undefined,
      effort: undefined,
      permissionMode: undefined,
      mode: 'plan'
    })
    expect(toChoices({ folder: 'app', providerId: 'ungueltig', mode: 'falsch' })).toEqual({
      folder: 'app',
      providerId: undefined,
      model: undefined,
      effort: undefined,
      permissionMode: undefined,
      mode: undefined
    })
    expect(toChoices({ folder: 'app', model: 'sonnet' })).toEqual({
      folder: 'app',
      providerId: undefined,
      model: 'sonnet',
      effort: undefined,
      permissionMode: undefined,
      mode: undefined
    })
  })
})

describe('rememberedChoices', () => {
  it('steht ohne gemerkten Eintrag überall auf „Standard“', () => {
    expect(rememberedChoices(data, environment)).toEqual({
      folder: '',
      model: undefined,
      effort: undefined,
      permissionMode: undefined
    })
  })

  it('übergeht bypassPermissions auch beim Lesen, weil sich die Datei von Hand ändern lässt', () => {
    writeFileSync(
      file,
      JSON.stringify({ [environment]: { folder: 'app', model: 'opus', permissionMode: 'bypassPermissions' } })
    )

    expect(rememberedChoices(data, environment)).toEqual({
      folder: 'app',
      model: 'opus',
      effort: undefined,
      permissionMode: undefined
    })
  })
})

describe('rememberChoices', () => {
  it('merkt sich die Wahl je Umgebung und lässt andere stehen', () => {
    rememberChoices(data, absolutePath('/anderes'), { folder: '', model: 'haiku' })
    rememberChoices(data, environment, { folder: 'app', model: 'opus', effort: 'high', permissionMode: 'plan' })

    expect(stored()).toEqual({
      version: 1,
      '/anderes': { folder: '', model: 'haiku' },
      [environment]: { folder: 'app', model: 'opus', effort: 'high', permissionMode: 'plan' }
    })
  })

  it('behält bei bypassPermissions den Modus von vorher', () => {
    // Sonst fiele der Schnellstart auf „Standard“ zurück.
    rememberChoices(data, environment, { folder: '', permissionMode: 'acceptEdits' })
    rememberChoices(data, environment, { folder: 'app', permissionMode: 'bypassPermissions' })

    expect(rememberedChoices(data, environment)).toMatchObject({ folder: 'app', permissionMode: 'acceptEdits' })
  })

  it('merkt sich bei bypassPermissions ohne Vorgänger „Standard“', () => {
    rememberChoices(data, environment, { folder: '', permissionMode: 'bypassPermissions' })

    expect(stored()[environment].permissionMode).toBeUndefined()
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
      JSON.stringify({ [environment]: { folder: 4, model: 'opus', effort: ['max'], permissionMode: 'plan' } })
    )
    expect(rememberedChoices(data, environment)).toEqual({
      folder: '',
      model: 'opus',
      effort: undefined,
      permissionMode: 'plan'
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
