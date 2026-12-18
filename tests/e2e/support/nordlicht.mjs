import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import {
  clickClosingWindow,
  closeCurrentWindow,
  ensureClaude,
  exists,
  expect,
  find,
  inPage,
  page,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from './harness.mjs'
import { host } from './driver.mjs'
import { restoreAgents, seededAgentsText } from './start-state.mjs'
import {
  projectCard,
  startTitle,
  windowTitles,
  expectWindows,
  switchToNewWindow,
  environmentReady,
  showProjectGrid,
  showStartPage
} from './shared.mjs'

/**
 * Der Rahmen für alle Journeys und Eigenschaften mit dem Beispielprojekt: Jede Datei ruft ihn mit ihren Fällen auf;
 * der Titel der Gruppe bleibt derselbe, damit die Titel der Fälle gleich bleiben (architecture/106).
 */
export function nordlicht(define) {
  test.describe('Minimap mit dem Beispielprojekt Nordlicht', () => {
    let startWindow
    /**
     * Das Umgebungsfenster, das der Fall davor offen ließ. Der `afterEach` lädt es neu,
     * statt es zu schließen und eine neue Startseite zu öffnen: Ein neues Fenster
     * startet einen Renderer-Prozess und kostet 1,5 bis 2 s, das Neuladen etwa 0,1 s
     * (testing/100 und testing/101).
     */
    let keptWindow

    test.beforeAll(async () => {
      // Lief der Fall „Erster Start ohne claude“ nicht, etwa mit `--grep`, steht noch dessen Seite da.
      await rm(join(e2eRoot, 'claude-fehlt'), { force: true })
      await ensureClaude()
      // Jede Datei beginnt hier neu: Die Datei davor ließ eine Umgebung oder die Startseite offen.
      await showOnlyStartPage()
      await forgetLayouts()
      await expect(find('h1=Startseite')).toBeVisible()
    })

    async function findStartWindow() {
      for (const handle of windows()) {
        // Ein Fenster, dessen Oberfläche abstürzte, bleibt für Playwright abgestürzt, auch neu geladen (Feinschliff 19).
        if (await exists(find('h1=Startseite', handle)).catch(() => false)) return handle
      }
      return undefined
    }

    /**
     * Das Fenster der Umgebung, wenn es das einzige ist und sich weiterverwenden lässt:
     * nicht minimiert, nicht im Vollbild des Systems, Oberfläche nicht abgestürzt.
     */
    async function reusableProjectWindow() {
      const open = windows()
      if (open.length !== 1) return undefined
      const reusable = await host.window.isOnlyAndUsable(projectName).catch(() => false)
      return reusable ? open[0] : undefined
    }

    // Jeder Fall beginnt mit genau einem Fenster und den Sessions der Vorlage: mit dem eben neu
    // geladenen Fenster der Umgebung, wenn der Fall davor nur dieses offen ließ, sonst mit der
    // Startseite. `openProject()` nimmt das eine wie das andere; Fälle, die auf der Startseite
    // beginnen, holen sie mit `startPage()`.
    test.afterEach(async () => {
      // Bricht Playwright einen Fall wegen der Zeit ab, läuft dessen `finally` nicht mehr rechtzeitig:
      // Seine Sessions blieben sonst in der Liste, und die Fälle danach griffen deren Kacheln.
      await restoreAgents()
      keptWindow = await reusableProjectWindow()
      if (keptWindow) {
        try {
          await switchTo(keptWindow)
          // Shells überstehen das Neuladen (terminal/48): Ein Fenster mit Shells schließt über den
          // Weg der Startseite, damit der nächste Fall ohne sie beginnt.
          if ((await inPage(() => window.minimap.shell.kept())).length) throw new Error('Das Fenster hat Shells.')
          // Was der Fall im Fenster eingestellt hat und ein Neuladen überlebt.
          await host.viewport.clear()
          await host.media.emulate({ reducedMotion: null })
          // Jeder Fall beginnt ohne gemerkte Anordnung (app-rahmen/43): Das Neuladen schreibt, was wartet.
          await inPage(() => window.minimap.app.setLayout(null))
          // Neu laden beendet, was die Seite im Hauptprozess hielt (`page/window-scope.ts`), und
          // Canvas schreibt Offenes weg, wie beim Schließen. Vor dem nächsten Fall, nicht in ihm.
          await keptWindow.reload()
          // Auch wenn `agents.json` jetzt wie vorher ist: Ein Fall kann sie geändert und im
          // `finally` selbst zurückgeschrieben haben. Ohne Änderung ist das eine Abfrage.
          await waitForSeededActivity()
          return
        } catch (error) {
          // Der Weg von vorher über die Startseite. Er kostet mehr, geht aber immer.
          console.warn(`Umgebungsfenster nicht weiterverwendet: ${error instanceof Error ? error.message : error}`)
          keptWindow = undefined
        }
      }
      await showOnlyStartPage()
      await forgetLayouts()
    })

    /** Ohne Fenster der Umgebung: Die nächste beginnt ohne gemerkte Anordnung (app-rahmen/43). */
    function forgetLayouts() {
      return rm(join(e2eRoot, 'profile', 'layouts.json'), { force: true })
    }

    /**
     * Wartet, bis der Hauptprozess die Sessions der Vorlage wieder als einzige laufende kennt.
     * Er fragt `claude agents` nur alle 2 s ab. Legt der nächste Fall eine Session mit derselben
     * ID gleich wieder an, sähe er sie sonst nie verschwinden und hielte sie für die von eben,
     * samt beendetem Terminal. Mit einem neuen Fenster lag immer eine Abfrage dazwischen.
     */
    async function waitForSeededActivity() {
      const seeded = JSON.stringify(
        JSON.parse(seededAgentsText())
          .map(({ sessionId }) => sessionId)
          .sort()
      )
      let seen
      await waitUntil(
        async () => {
          seen = JSON.stringify(
            await inPage(async () =>
              (await window.minimap.sessions.list()).sessions
                // Eine Session, die nicht (mehr) läuft, steht als `nowhere` darin.
                .filter(({ location }) => location !== undefined && location !== 'nowhere')
                .map(({ id }) => id)
                .sort()
            )
          )
          return seen === seeded
        },
        { timeout: 8_000 }
      ).catch(() => {
        throw new Error(
          `Der Hauptprozess kennt nach dem Fall nicht wieder nur die Sessions der Vorlage: ${seen}, erwartet ${seeded}`
        )
      })
    }

    /** Die Startseite als einziges Fenster. */
    async function showOnlyStartPage() {
      // Der native Fenstertitel kann schon da sein, während der Renderer die Startseite noch lädt.
      startWindow = (await windowTitles()).includes(startTitle)
        ? await waitUntil(findStartWindow, { timeoutMsg: 'Das Fenster mit der Startseite fehlt.' })
        : await showStartPage()
      let stuck = false
      for (const handle of windows()) {
        if (handle === startWindow) continue
        try {
          await switchTo(handle)
          await closeCurrentWindow()
        } catch {
          // Ein Fenster, dessen Oberfläche abstürzte, lässt sich so nicht mehr schließen (Feinschliff 19).
          stuck = true
        }
      }
      if (stuck) {
        await host.window.closeAllExcept(startTitle)
        await expectWindows(startTitle)
      }
      await switchTo(startWindow)
    }

    /**
     * Für Fälle, die auf der Startseite beginnen. Ließ der Fall davor die Umgebung offen,
     * öffnet es die Startseite wieder und schließt die Umgebung.
     */
    async function startPage() {
      if (keptWindow) {
        keptWindow = undefined
        await showOnlyStartPage()
        await forgetLayouts()
      }
      return startWindow
    }

    /** Die Umgebung ist offen, und die Startseite hat sich geschlossen. */
    async function switchToProjectWindow() {
      const projectWindow = await switchToNewWindow([startWindow], environmentReady)
      await expectWindows(projectName)
      return projectWindow
    }

    /** Das Projekt zunächst so öffnen, wie der Nutzer es sieht. */
    async function openDashboard() {
      const kept = keptWindow
      keptWindow = undefined
      if (kept && !kept.isClosed()) {
        await switchTo(kept)
        // Noch einmal neu laden: Die Seite liest dann Sessions und Dateien wie ein neues Fenster,
        // auch was der Fall oder sein `beforeEach` eben erst angelegt hat.
        await kept.reload()
        await expect(find(environmentReady)).toBeVisible()
        await expectWindows(projectName)
        return kept
      }
      // Nach restartApp gehört die bisherige Startseite noch zum alten Prozess.
      // Das Fenster der angeklickten Karte darf nicht als neue Umgebung zählen.
      startWindow = page()
      // Unter macOS geht das Fenster mit der Karte gelegentlich noch während des Klicks zu.
      await clickClosingWindow(projectCard())
      return switchToProjectWindow()
    }

    /** Die bestehenden Journeys beginnen mit geladenen Sessions im Raster. */
    async function openProject() {
      const projectWindow = await openDashboard()
      await showProjectGrid()
      return projectWindow
    }

    /** Startet Electron mit demselben Profil neu und öffnet Nordlicht von der frischen Startseite aus. */
    async function restartAndOpenProject() {
      const previousWindow = page()
      await restartApp()
      expect(previousWindow.isClosed()).toBe(true)
      await expect(find('h1=Startseite')).toBeVisible()
      await expect(projectCard()).toBeEnabled()
      return openProject()
    }

    // Die Fälle lesen und setzen das Startfenster, das dieser Rahmen für den `afterEach` führt.
    const start = {
      get window() {
        return startWindow
      },
      set window(handle) {
        startWindow = handle
      }
    }
    define({ openDashboard, openProject, restartAndOpenProject, startPage, start, switchToProjectWindow })
  })
}
