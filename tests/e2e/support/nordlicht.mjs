import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import {
  clickClosingWindow,
  closeCurrentWindow,
  ensureClaude,
  exists,
  expect,
  find,
  findAll,
  inPage,
  page,
  pause,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from './harness.mjs'
import { host } from './driver.mjs'
import { agentsFile, finishedSessionId, restoreAgents, seededAgentsText } from './start-state.mjs'
import {
  projectCard,
  startTitle,
  windowTitles,
  expectWindows,
  switchToNewWindow,
  environmentReady,
  showStartPage,
  project
} from './shared.mjs'

/** Der vordere Tab in der Leiste über dem Hauptbereich (app-rahmen/92), gleich, was er zeigt. */
const frontTab = '//*[@role="tablist" and @aria-label="Tabs"]//*[@role="tab" and @aria-selected="true"]'
/** Sein Titel, der Anfang des Namens („Studio, loser Tab, Tab 1 von 1“); ohne Tab `undefined`. */
async function frontTabTitle() {
  const [name] = await findAll(frontTab).evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute('aria-label')))
  return name?.split(', ')[0]
}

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
     * (testing/100 und testarchitektur/51).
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
          // Erst warten, bis der Hauptprozess die Sessions der Vorlage wieder als einzige kennt, dann neu
          // laden: Sonst zeigt die neu geladene Seite aus seiner letzten Abfrage noch die Kacheln der eben
          // entfernten Sessions und hängt sie an, und er protokolliert je Kachel „Keine kurze ID“ (testarchitektur/75).
          // Auch wenn `agents.json` jetzt wie vorher ist: Ein Fall kann sie geändert und im `finally` selbst
          // zurückgeschrieben haben. Ohne Änderung ist das eine Abfrage.
          await waitForSeededActivity()
          // Die neue Seite beendet, was die alte im Hauptprozess hielt (`page/connection-scope.ts`), und
          // Canvas schreibt Offenes weg, wie beim Schließen. Vor dem nächsten Fall, nicht in ihm.
          // Jeder Fall beginnt ohne gemerkte Tabs (app-rahmen/43, 95). Ein `setLayout(null)` aus der Seite hielte
          // nicht: Die Seite kennt ihre Tabs noch und schreibt sie bei der nächsten Änderung wieder, etwa wenn ihr
          // Ticket verschwindet; beim Neuladen schreibt der Hauptprozess, was wartet. Darum erst die Seite
          // verlassen: Mit der neuen Seite endet ihr Bereich, ihr Schreiber schreibt, was wartet, und ist fort.
          // Dann die Datei löschen, die keine Seite mehr überschreibt, und die Umgebung wieder laden.
          const url = keptWindow.url()
          await keptWindow.goto('about:blank')
          await forgetLayouts()
          await keptWindow.goto(url)
          return
        } catch (error) {
          // Der Weg von vorher über die Startseite. Er kostet mehr, geht aber immer.
          console.warn(`Umgebungsfenster nicht weiterverwendet: ${error instanceof Error ? error.message : error}`)
          keptWindow = undefined
        }
      }
      await settleInProjectWindow()
      await showOnlyStartPage()
      await forgetLayouts()
    })

    /**
     * Auf dem Weg über die Startseite: Das nächste Fenster der Umgebung liest die Sessions aus der letzten
     * Abfrage des Hauptprozesses wie ein neu geladenes (testarchitektur/75). Darum auch hier warten, wenn noch ein
     * Fenster von Nordlicht antwortet (es kennt die erste Session der Vorlage); ein abgestürztes oder hängendes
     * und eines einer anderen Umgebung zählen nicht.
     */
    async function settleInProjectWindow() {
      const [first] = JSON.parse(seededAgentsText()).map(({ sessionId }) => sessionId)
      for (const handle of windows()) {
        const listing = handle.evaluate(
          async (id) => (await window.minimap.sessions.list()).sessions.some((session) => session.id === id),
          first
        )
        if (!(await Promise.race([listing.catch(() => false), pause(2_000).then(() => false)]))) continue
        await switchTo(handle)
        await waitForSeededActivity().catch((error) => console.warn(error instanceof Error ? error.message : error))
        return
      }
    }

    /** Ohne Fenster der Umgebung: Die nächste beginnt ohne gemerkte Anordnung (app-rahmen/43). */
    function forgetLayouts() {
      return rm(join(e2eRoot, 'profile', 'layouts.json'), { force: true })
    }

    /**
     * Wartet, bis der Hauptprozess die Sessions der Vorlage wieder als einzige laufende kennt.
     * Er fragt `claude agents` nur alle 2 s ab. Legt der nächste Fall eine Session mit derselben
     * ID gleich wieder an, sähe er sie sonst nie verschwinden und hielte sie für die von eben,
     * samt beendetem Terminal.
     *
     * Lief eine Session der Vorlage im Hintergrund (eine Journey hat sie dorthin gelegt), sagt die Liste
     * nicht, ob der Hauptprozess `agents.json` schon wieder gelesen hat: Die IDs stimmen ohnehin, und
     * hängt das Fenster an ihr, heißt ihr Ort `app`. Die neu geladene Seite hinge sich sonst aus der
     * alten Abfrage an, und er protokollierte „Keine kurze ID“ (testarchitektur/75). Dann zwei Abfragen
     * abwarten: eine, die die beendete Session der Vorlage als Probe im Terminal laufen sieht (dort hängt
     * sich kein Fenster an), und eine, die sie wieder beendet sieht.
     */
    async function waitForSeededActivity() {
      const template = JSON.parse(seededAgentsText())
      const seeded = template.map(({ sessionId }) => sessionId).sort()
      if (!(await waitForRunning(seeded))) return
      const probe = {
        sessionId: finishedSessionId,
        kind: 'interactive',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      try {
        await writeFile(agentsFile, JSON.stringify([...template, probe]))
        await waitForRunning([...seeded, finishedSessionId].sort())
      } finally {
        // Auch wenn die Probe ausbleibt: Der nächste Fall beginnt mit agents.json der Vorlage.
        await restoreAgents()
      }
      await waitForRunning(seeded)
    }

    /**
     * Wartet, bis der Hauptprozess genau diese Sessions laufen sieht. `true`, wenn eine davon im
     * Hintergrund oder in der App läuft.
     * @param {string[]} expected sortiert
     */
    async function waitForRunning(expected) {
      const wanted = JSON.stringify(expected)
      let seen
      let held = false
      await waitUntil(
        async () => {
          const running = await inPage(async () =>
            (await window.minimap.sessions.list()).sessions
              // Eine Session, die nicht (mehr) läuft, steht als `nowhere` darin; hängt sie noch in diesem
              // Fenster, als `app` mit dem Status `ended`, bis das Neuladen sie löst.
              .filter(({ location, status }) => location !== undefined && location !== 'nowhere' && status !== 'ended')
              .map(({ id, location }) => ({ id, location }))
          )
          seen = JSON.stringify(running.map(({ id }) => id).sort())
          held = running.some(({ location }) => location === 'background' || location === 'app')
          return seen === wanted
        },
        { timeout: 8_000 }
      ).catch(() => {
        throw new Error(`Der Hauptprozess kennt nach dem Fall nicht wieder nur ${wanted}, sondern ${seen}.`)
      })
      return held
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

    /**
     * Die Umgebung ist offen, und die Startseite hat sich geschlossen. `ready` ist das Zeichen dafür; ohne steht
     * das Raster vorn.
     */
    async function switchToProjectWindow(ready = environmentReady) {
      const projectWindow = await switchToNewWindow([startWindow], ready)
      await expectWindows(projectName)
      return projectWindow
    }

    async function openProject(ready = environmentReady) {
      const kept = keptWindow
      keptWindow = undefined
      if (kept && !kept.isClosed()) {
        await switchTo(kept)
        // Noch einmal neu laden: Die Seite liest dann Sessions und Dateien wie ein neues Fenster,
        // auch was der Fall oder sein `beforeEach` eben erst angelegt hat.
        await kept.reload()
        await expect(find(ready)).toBeVisible()
        await expectWindows(projectName)
        return kept
      }
      // Nach restartApp gehört die bisherige Startseite noch zum alten Prozess.
      // Das Fenster der angeklickten Karte darf nicht als neue Umgebung zählen.
      startWindow = page()
      // Unter macOS geht das Fenster mit der Karte gelegentlich noch während des Klicks zu.
      await clickClosingWindow(projectCard())
      return switchToProjectWindow(ready)
    }

    /**
     * Startet Electron mit demselben Profil neu (`options` wie bei `restartApp`) und öffnet Nordlicht von der frischen
     * Startseite aus. Die Tabs
     * überstehen den Neustart (app-rahmen/95): Vorn steht, was vorher vorn stand, nicht unbedingt das Raster.
     * Bereit ist das Fenster darum, sobald wieder der Tab vorn steht, der es vorher war; was er zeigt, prüft der Fall.
     * Irgendein vorderer Tab genügt nicht: Zuerst steht kurz ein vorläufiger Tab „Sessions“ da, mit offener Seitenleiste,
     * die das Studio gleich darauf einklappt (testarchitektur/98). Mit `options` kann ein anderer Tab vorn stehen, etwa
     * nach `whileClosed`; dann zählt jeder.
     */
    async function restartAndOpenProject(options) {
      const previousWindow = page()
      const before = options ? undefined : await frontTabTitle()
      await restartApp(options)
      expect(previousWindow.isClosed()).toBe(true)
      await expect(find('h1=Startseite')).toBeVisible()
      await expect(projectCard()).toBeEnabled()
      const projectWindow = await openProject(frontTab)
      if (before !== undefined) await expect.poll(frontTabTitle).toBe(before)
      return projectWindow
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
    define({ openProject, restartAndOpenProject, startPage, start, switchToProjectWindow })
  })
}
