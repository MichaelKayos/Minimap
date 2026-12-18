// Job 11 „Eine Shell nutzen“, Use Case 1 (job.md). Die Shell ist tests/e2e/fixtures/fake-shell.cjs
// (tests/fakes/platform.ts), keine echte `pwsh` oder Login-Shell; Ordner und Umgebung gibt ihr der Hauptprozess.
import { join } from 'node:path'
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { projectName } from '../../fixtures/fixtures.mjs'
import {
  backToGrid,
  chooseInEntryMenu,
  menuOf,
  project,
  readmeShot,
  restoreMenus,
  sidebarTab
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, bufferText, kept, newTerminal, shellInput, shellTile, tileOf } from './ausgangslage.mjs'

const title = `Terminal · ${projectName}`

nordlicht(({ openProject }) => {
  test.describe('Eine Shell nutzen › Shell öffnen', () => {
    useStartState()
    // Das Rechtsklick-Menü des Explorers fängt der Treiber ab; danach wieder das echte.
    test.afterEach(() => restoreMenus())

    test('„Neues Terminal“ öffnet eine Shell im Projektordner mit der Tastatur darin, ihre Kachel steht im Raster', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        // Im Bereich Sessions hieße auch das Plus der Gruppe „Terminals“ so; der Explorer steht unter Dateien.
        await sidebarTab('explorer').click()
        await expect(newTerminal()).toBeEnabled()
      })

      await test.step('„Neues Terminal“', async () => {
        await newTerminal().click()
        await expect(byRole('heading', title)).toBeVisible()
      })

      await test.step('Die Shell meldet sich, die Tastatur ist in ihr', async () => {
        await expect.poll(bufferText).toContain('fake$')
        await expect(shellInput()).toBeFocused()
      })

      await test.step('`pwd` tippen, Enter', async () => {
        await keys('pwd', Key.Enter)
        await expect.poll(bufferText).toContain(project)
      })

      await test.step('`env TERM` und `env CLAUDECODE`: Farben ja, nichts von Claude Code', async () => {
        await keys('env TERM', Key.Enter)
        await keys('env CLAUDECODE', Key.Enter)
        await expect.poll(bufferText).toMatch(/TERM=xterm-256color[\s\S]*CLAUDECODE=\(leer\)/)
        await readmeShot('shell-vollbild')
      })

      await test.step('Zurück zum Raster', async () => {
        await backToGrid()
        await expect(shellTile(title)).toBeVisible()
      })

      await test.step('Die Kachel sagt „offen“ und zeigt das Terminal', async () => {
        await expect(tileOf(title)).toContainText('offen')
        await expect(byRole('textbox', 'Terminal input', tileOf(title))).toBeAttached()
        await readmeShot('shell-kachel')
      })

      await test.step('Kachel öffnen', async () => {
        await shellTile(title).click()
        await expect(shellInput()).toBeFocused()
      })

      await test.step('Der Hauptprozess hält genau diese eine Shell', async () => {
        expect(await kept()).toHaveLength(1)
      })
    })

    test('„Terminal hier öffnen“ am Ordner src startet die Shell in src', async () => {
      await test.step('Umgebung Nordlicht öffnen, Dateien', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await expect(byRole('treeitem', 'src')).toBeVisible()
      })

      await test.step('Rechtsklick auf src', async () => {
        const items = await menuOf(byRole('treeitem', 'src'))
        expect(items).toContainEqual(['Terminal hier öffnen', true])
      })

      await test.step('„Terminal hier öffnen“ wählen', async () => {
        await chooseInEntryMenu('Terminal hier öffnen')
        await expect(byRole('heading', 'Terminal · src')).toBeVisible()
      })

      await test.step('Die Shell meldet sich, die Tastatur ist in ihr', async () => {
        await expect.poll(bufferText).toContain('fake$')
        await expect(shellInput()).toBeFocused()
      })

      await test.step('`pwd` tippen, Enter: die Shell läuft in src', async () => {
        await keys('pwd', Key.Enter)
        await expect.poll(bufferText).toContain(join(project, 'src'))
      })
    })
  })
})
