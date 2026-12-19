/**
 * Der Werkzeugsatz „extensions“ im Prozess für die Schleife von Ollama (ollama-integration/10, G12, G28): dieselben
 * Werkzeuge wie am MCP-Endpunkt, mit echten Ordnern. Das Recht hat eine Session nur, wenn ihr Arbeitsordner in einer
 * offenen Umgebung liegt und der Ordner der einen Erweiterung darin; sonst `not-granted`, und nichts geschieht.
 */
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { extensionToolsInProcess } from '@src/main/adapters/extension-tools/in-process'
import { absolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'

const template = resolve('packages/extension-api/template')

let root: string
let environment: string
let extension: string
let asked: string[]

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-ext-local-')))
  environment = join(root, 'projekt')
  extension = join(environment, '.minimap', 'extensions', 'zaehler')
  mkdirSync(join(environment, 'src'), { recursive: true })
  asked = []
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function calls(folder: () => string = () => extension) {
  return extensionToolsInProcess({
    template,
    environments: () => [absolutePath(environment)],
    platform: pathPlatformFor(process.platform),
    target: () => ({
      folder: folder(),
      ask: async (op) => (asked.push(op), { ok: true, result: { id: 'zaehler', state: 'ready' } })
    })
  })
}

describe('Werkzeugsatz „extensions“ im Prozess (G12)', () => {
  it('ruft die Werkzeuge der einen Erweiterung im Arbeitsordner der Session', async () => {
    const tools = calls()
    const cwd = absolutePath(environment)
    expect(await tools.available(cwd)).toBe(true)
    expect(await tools.call(cwd, 'extension_status', {})).toEqual({
      ok: true,
      result: { id: 'zaehler', state: 'ready' }
    })
    expect(asked).toEqual(['status'])
    expect(await tools.call(cwd, 'validate_manifest', {})).toMatchObject({ reason: 'missing' })
  })
})

describe('Schnittmenge aus Werkzeug und Session (G28)', () => {
  it('ohne Recht, wenn die Erweiterung nicht im Arbeitsordner liegt; nichts geschieht', async () => {
    const outside = join(root, 'nutzerdaten', 'extensions', 'zaehler')
    for (const [folder, cwd] of [
      [extension, join(environment, 'src')],
      [outside, environment]
    ] as const) {
      const tools = calls(() => folder)
      expect(await tools.available(absolutePath(cwd))).toBe(false)
      expect(await tools.call(absolutePath(cwd), 'scaffold_extension', {})).toEqual({ reason: 'not-granted' })
    }
    expect(existsSync(outside)).toBe(false)
    expect(existsSync(extension)).toBe(false)
    expect(asked).toEqual([])
  })

  it('ohne Recht außerhalb einer offenen Umgebung und ohne Erweiterung der Umgebung', async () => {
    const elsewhere = absolutePath(mkdtempSync(join(tmpdir(), 'minimap-ext-fremd-')))
    try {
      expect(await calls().available(elsewhere)).toBe(false)
    } finally {
      rmSync(elsewhere, { recursive: true, force: true })
    }
    const none = extensionToolsInProcess({
      template,
      environments: () => [absolutePath(environment)],
      platform: pathPlatformFor(process.platform),
      target: () => ({ reason: 'not-development-folder' })
    })
    expect(await none.available(absolutePath(environment))).toBe(false)
    expect(await none.call(absolutePath(environment), 'extension_status', {})).toEqual({ reason: 'not-granted' })
  })
})
