// Job 16 „Minimap einstellen“, Use Case 11 (job.md, erweiterungen/28 und 29). Echt sind die Dateien der Erweiterung
// in den Nutzerdaten (`extensions/notiz-stapel/`), das Menü des Hauptprozesses mit ihrem Befehl und ihrem Eintrag
// unter „Gehe zu“, ihr Renderer-Bündel über das Protokoll `minimap-extension:` und der Schalter über IPC. Platz,
// Titel aus dem Katalog, Kürzel und Rückfall prüfen tests/unit/main/ipc/plugins/user-menu.test.ts, Bereich, Liste
// und Zähler tests/unit/renderer/src/components/frame/user-plugin-area.test.ts und
// tests/unit/renderer/src/frame/user-areas.node.test.ts, das Statuswort
// tests/unit/renderer/src/components/frame/EnvironmentStatusBar.status.test.ts.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, e2eRoot, expect, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { trustUserExtensions } from '../../support/user-extension-trust.mjs'
import { group, outlineEntry, settingsButton, useStartState } from './ausgangslage.mjs'

const userExtensions = join(e2eRoot, 'profile', 'extensions')
const extension = join(userExtensions, 'notiz-stapel')

const manifest = {
  id: 'notiz-stapel',
  name: 'Notiz-Stapel',
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  contributes: {
    commands: { zeigen: { title: 'show', menu: 'view' } },
    ribbonAreas: { liste: { title: 'notes', icon: 'list', before: 'workflows', focus: true, overview: false } },
    status: { words: ['shown'] }
  },
  messages: {
    en: { show: 'Show notes', notes: 'Notes', shown: 'shown' },
    de: { show: 'Notizen zeigen', notes: 'Notizen', shown: 'gezeigt' }
  }
}

// `vue` kommt vom Host (Q14). Der Befehl setzt das Statuswort, die Liste steht in der Seitenleiste.
const bundle = `import { h } from 'vue'
export default {
  commands: { zeigen: (context) => context.api.status.set('shown') },
  sidebarLists: { liste: { setup: () => () => h('p', { class: 'notiz-liste', tabindex: -1 }, 'Erste Notiz') } }
}
`

/** Der Befehl im Menü „Ansicht“ und der Eintrag unter „Gehe zu“; `undefined` heißt: Es gibt ihn nicht. */
const menuEntry = (id) => host.menu.checked(id)
const areaButton = () => byRole('button', 'Notizen', byRole('navigation', 'Bereiche'))
const statusWord = () => byRole('button', 'gezeigt')
const extensionSwitch = () => byRole('checkbox', /^Notiz-Stapel/, group('Erweiterungen'))

async function openExtensions() {
  await settingsButton().click()
  await outlineEntry('Erweiterungen').click()
  // Den Fokus nach dem Sprung prüft Use Case 5; hier geht es um die Zeile.
  await expect(extensionSwitch()).toBeVisible()
}

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Beiträge einer Nutzer-Erweiterung', () => {
    useStartState()
    test.beforeEach(async () => {
      await mkdir(join(extension, 'dist'), { recursive: true })
      await writeFile(join(extension, 'extension.json'), JSON.stringify(manifest))
      await writeFile(join(extension, 'dist', 'renderer.js'), bundle)
      await trustUserExtensions()
    })
    test.afterEach(async () => {
      await rm(userExtensions, { recursive: true, force: true })
    })

    // 1. Nordlicht mit der Erweiterung „Notiz-Stapel“ in den Nutzerdaten öffnen, „Einstellungen“, „Erweiterungen“ → sie steht als „an“; „Ansicht › Notizen zeigen“ und „Gehe zu › Notizen“ stehen im Menü, „Notizen“ im Ribbon.
    // 2. „Ansicht › Notizen zeigen“ → das Bündel lädt, in der Statusleiste steht „gezeigt“.
    // 3. „Gehe zu › Notizen“ → der Bereich ist gewählt, seine Liste aus dem Bündel steht in der Seitenleiste.
    // 4. „Einstellungen“, „Erweiterungen“, Notiz-Stapel abhaken → „aus“; ohne Neustart fehlen beide Einträge im Menü, der Bereich im Ribbon und das Statuswort.
    test('Menü, Ribbon und Statuswort einer Nutzer-Erweiterung stehen da und gehen mit ihrem Schalter ohne Neustart', async () => {
      await test.step('Nordlicht öffnen, die Erweiterung steht als „an“: Befehl, Eintrag unter „Gehe zu“ und Bereich', async () => {
        await openProject()
        // Die Liste liest die Nutzerdaten neu; die App lief schon, bevor die Erweiterung dazukam.
        await openExtensions()
        await expect(extensionSwitch()).toHaveAccessibleDescription('an · Fenster startbereit')
        await expect.poll(() => menuEntry('notiz-stapel.zeigen')).toBe(false)
        await expect.poll(() => menuEntry('notiz-stapel.go-liste')).toBe(false)
        await expect(areaButton()).toBeVisible()
      })

      await test.step('„Ansicht › Notizen zeigen“ setzt das Statuswort', async () => {
        // Über die ID: „Ansicht“ heißt unter macOS „Darstellung“.
        await host.menu.clickId('notiz-stapel.zeigen', { window: projectName })
        await expect(statusWord()).toBeVisible()
      })

      await test.step('„Gehe zu › Notizen“ zeigt die Liste aus dem Bündel', async () => {
        await host.menu.clickId('notiz-stapel.go-liste', { window: projectName })
        await expect(areaButton()).toHaveAttribute('aria-current', /.+/)
        await expect(page().getByText('Erste Notiz', { exact: true })).toBeVisible()
      })

      await test.step('Abschalten nimmt alles ohne Neustart', async () => {
        await openExtensions()
        await extensionSwitch().uncheck()
        await expect(extensionSwitch()).toHaveAccessibleDescription('aus')
        await expect.poll(() => menuEntry('notiz-stapel.zeigen')).toBeUndefined()
        await expect.poll(() => menuEntry('notiz-stapel.go-liste')).toBeUndefined()
        await expect(areaButton()).toBeHidden()
        await expect(statusWord()).toBeHidden()
      })
    })
  })
})
