import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Das Typenpaket `@minimap/extension-api` und seine Vorlage (erweiterungen/09, Q15): Der Host erfüllt, was das Paket
 * Autoren verspricht; die Vorlage baut eine Beispiel-Erweiterung zu ESM-Bündeln, die der Host beim ersten Gebrauch
 * mit dem Kontextobjekt ausführt.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import { afterAll, describe, expect, expectTypeOf, it, onTestFinished, vi } from 'vitest'
import type * as Package from '@minimap/extension-api'
import type { ExtensionApi } from '@src/shared/extension-api/api'
import { lazyExtension } from '@src/shared/extension-api/lazy'
import { readManifest } from '@src/shared/extension-api/manifest'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { absolutePath } from '@src/shared/brands'
import { corePlugins } from '@src/shared/plugins'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { fakeAppData } from '@tests/fakes/app-data'

const template = join('packages', 'extension-api', 'template')
const out = mkdtempSync(join(tmpdir(), 'minimap-extension-'))
afterAll(() => rmSync(out, { recursive: true, force: true }))

/** Das Bündel mit der Laufzeit des Pakets und `vue` statt der Importe, wie der Host sie bereitstellt (Q14). */
function hosted(bundle: string): string {
  const runtime = readFileSync(join('packages', 'extension-api', 'index.js'), 'utf8')
  const url = `data:text/javascript;base64,${Buffer.from(runtime).toString('base64')}`
  const vue = pathToFileURL(resolve('node_modules', 'vue', 'dist', 'vue.runtime.esm-bundler.js')).href
  const file = join(out, `hosted-${bundle}`)
  writeFileSync(
    file,
    readFileSync(join(out, bundle), 'utf8')
      .replaceAll('"@minimap/extension-api"', `"${url}"`)
      .replaceAll('"vue"', `"${vue}"`)
  )
  return pathToFileURL(file).href
}

describe('Typenpaket @minimap/extension-api (erweiterungen/09)', () => {
  it('das Paket gibt die Typen des Hosts weiter: dieselbe Fläche, ohne Terminal, Benachrichtigung und Ton', () => {
    expectTypeOf<Package.ExtensionApi>().toEqualTypeOf<ExtensionApi>()
    expectTypeOf<keyof Package.ExtensionApi>().toEqualTypeOf<
      | 'id'
      | 'files'
      | 'sessions'
      | 'tickets'
      | 'commands'
      | 'settings'
      | 'data'
      | 'logger'
      | 'diagnostics'
      | 'environment'
      | 'events'
      | 'ext'
      | 'workflows'
      | 'git'
      | 'status'
    >()
  })

  it('das Manifest der Vorlage ist gültig', () => {
    const read = readManifest(JSON.parse(readFileSync(join(template, 'extension.json'), 'utf8')))
    expect(read).not.toHaveProperty('reason')
  })

  it('die Vorlage baut die Beispiel-Erweiterung zu ESM-Bündeln; vue, pinia und die API bleiben Importe', async () => {
    await build({
      root: template,
      configFile: join(template, 'vite.config.ts'),
      logLevel: 'silent',
      build: { outDir: out, emptyOutDir: true }
    })
    for (const bundle of ['renderer.js', 'main.js']) {
      const code = readFileSync(join(out, bundle), 'utf8')
      expect(code, bundle).toMatch(/^import .* from "@minimap\/extension-api";$/m)
      expect(code, bundle).toMatch(/^export \{/m)
      expect(code, bundle).not.toMatch(/\brequire\(/)
    }
  }, 60_000)

  it('der Host führt das gebaute Bündel beim ersten Befehl aus, mit dem Kontextobjekt (Q17)', async () => {
    const info = vi.fn()
    const setStatus = vi.fn(async () => ({ set: true as const }))
    const api = {
      environment: { active: async () => ({ environment: '/repo' }) },
      tickets: {
        list: async () => ({
          tickets: [{ status: 'needs-triage' }, { status: 'resolved' }, { status: 'ready-for-agent' }]
        })
      },
      settings: { get: async () => ({ nurOffen: true }) },
      // Das Statuswort nach dem Zählen (erweiterungen/28).
      status: { set: setStatus },
      logger: { info, warn: vi.fn(), error: vi.fn() }
    } as unknown as ExtensionApi
    const load = vi.fn(() => import(/* @vite-ignore */ hosted('renderer.js')))
    const extension = lazyExtension(load, api)
    expect(load).not.toHaveBeenCalled()
    expect(await extension.run('zaehlen')).toEqual({ ran: true })
    expect(info).toHaveBeenCalledWith('Tickets: 2')
    expect(setStatus).toHaveBeenCalledWith('counted')
  })

  it('der Haupt-Teil abonniert beim Start ein Ereignis und gibt das Abo beim Abschalten frei', async () => {
    const unsubscribe = vi.fn()
    const on = vi.fn(() => unsubscribe)
    const api = {
      data: { loadData: async () => ({ data: { moves: 2 } }), saveData: vi.fn(async () => ({ saved: true })) },
      events: { on },
      logger: { error: vi.fn() }
    } as unknown as ExtensionApi
    const extension = lazyExtension(() => import(/* @vite-ignore */ hosted('main.js')), api)
    expect(await extension.run('fehlt')).toEqual({ reason: 'unknown-command' })
    expect(on).toHaveBeenCalledWith('ticket.moved', expect.any(Function))
    extension.dispose()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})

describe('Die Vorlage als Nutzer-Erweiterung (erweiterungen/10)', () => {
  it('erscheint aus den Nutzerdaten mit Seite, Befehl und Einstellung, ohne dass ihr Code läuft', async () => {
    // Aufgelöst wie die Umgebung beim Öffnen: Unter macOS liegt der Temp-Ordner hinter `/var`, unter Windows steht er
    // mit kurzem Namen (`RUNNER~1`) da; `environmentFiles` prüft gegen den Ordner, wie er dasteht.
    const userData = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-nutzerdaten-')))
    onTestFinished(() => rmSync(userData, { recursive: true, force: true }))
    const folder = join(userData, 'ticket-zaehler')
    mkdirSync(folder)
    cpSync(join(template, 'extension.json'), join(folder, 'extension.json'))
    cpSync(out, join(folder, 'dist'), { recursive: true })
    const loader = createUserExtensions({
      files: environmentFiles,
      userFolder: absolutePath(userData),
      appVersion: '0.1.0',
      reserved: corePlugins.map(({ id }) => id),
      data: jsonExtensions(fakeAppData(), { error: () => {} })
    })
    const [found] = await loader.list()
    expect(found?.state).toEqual({ kind: 'ready' })
    expect(Object.keys(found?.manifest?.contributes.pages ?? {})).toEqual(['uebersicht'])
    expect(Object.keys(found?.manifest?.contributes.commands ?? {})).toEqual(['zaehlen'])
    expect(Object.keys(found?.manifest?.settings ?? {})).toEqual(['nurOffen'])
    const served = await loader.respond(extensionUrl('ticket-zaehler', 'dist/renderer.js'))
    const code = new TextDecoder().decode(served.body)
    expect(code).toContain('from "minimap-extension://host/vue.js"')
    expect(code).toContain('from "minimap-extension://host/extension-api.js"')
    expect(code).not.toMatch(/from "(vue|@minimap\/extension-api)"/)
  })

  it('die Seite lädt erst beim Öffnen und ist eine Komponente, die das Kontextobjekt als Prop nimmt', async () => {
    const load = vi.fn(() => import(/* @vite-ignore */ hosted('renderer.js')))
    const extension = lazyExtension(load, { logger: { error: vi.fn() } } as unknown as ExtensionApi)
    expect(load).not.toHaveBeenCalled()
    const page = await extension.page('uebersicht')
    expect(page).toMatchObject({ component: { props: { context: { required: true } } } })
    expect(load).toHaveBeenCalledOnce()
  })
})
