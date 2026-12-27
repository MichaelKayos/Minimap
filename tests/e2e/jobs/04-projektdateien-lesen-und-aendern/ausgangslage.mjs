// Ausgangslage für Job 04 „Projektdateien lesen und ändern“ (job.md): Nordlicht und dazu Dateien je
// Journey. `afterEach` löscht sie wieder und stellt zurück, was die Journey am Hauptprozess ersetzt
// (`host.mockShell`, Kontextmenü) und am Fenster verstellt hat (Ansicht, Größe).
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { preview, project, restoreMenus, sidebarTab } from '../../support/shared.mjs'

/** Der Pfad einer Datei der Umgebung, relativ angegeben wie im Explorer (`docs/Konzept.md`). */
export const inProject = (path) => join(project, ...path.split('/'))
export const read = (path) => readFile(inProject(path), 'utf8')
export const onDisk = (path) =>
  access(inProject(path)).then(
    () => true,
    () => false
  )

export const fileRow = (name) => byRole('treeitem', name)
/**
 * Eine Überschrift im gelesenen Markdown. Sie trägt Knöpfe zum Umschalten und für Aktionen, die ihr Name
 * mitnennt („Nordlicht Abschnitt „Nordlicht“ umschalten …“); erkannt wird sie am Anfang.
 */
export const previewHeading = (text) => byRole('heading', new RegExp(`^${text}(?: |$)`), preview())
export const editor = () => byRole('textbox', 'Text der Datei')
export const unsavedMark = () => byRole('img', 'Ungespeicherte Änderungen')
/** Eine Rückfrage im Fenster, am Text ihrer Überschrift erkannt. */
export const ask = (question) => byRole('dialog', question)
/** Ein Eintrag im Menü „Datei“, wie das Kürzel ihn auslöst; echte Tasten erreichen das Menü von macOS nicht. */
export const chooseInFileMenu = (label) => host.menu.click(['Datei', label], { window: projectName })

/** Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer ist der Bereich „Dateien“ im Ribbon. */
export const showFiles = () => sidebarTab('explorer').click()

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe` und gibt zurück, womit eine Journey Dateien
 * anlegt und den Hauptprozess ersetzt. Alles davon räumt `afterEach` auf, auch nach einem Abbruch.
 */
export function useStartState() {
  /** Pfade, die `afterEach` löscht (Ordner mit Inhalt). */
  const created = new Set()
  const mocks = []
  /** Größe des Fensters, bevor die Journey sie änderte. */
  let windowSize
  /** Was `afterEach` sonst noch freigibt, etwa eine offen gehaltene Datei. */
  const releases = []

  test.afterEach(async () => {
    for (const release of releases.splice(0)) await release()
    for (const mock of mocks.splice(0)) await mock.restore()
    await restoreMenus()
    await host.viewport.clear()
    if (windowSize) await host.window.resize({ containing: projectName }, windowSize[0], windowSize[1])
    windowSize = undefined
    await Promise.all([...created].map((path) => rm(inProject(path), { recursive: true, force: true })))
    created.clear()
  })

  /** Legt `path` mit `content` an; `afterEach` löscht es. */
  async function make(path, content) {
    created.add(path)
    await mkdir(dirname(inProject(path)), { recursive: true })
    await writeFile(inProject(path), content)
  }

  return {
    make,
    /** Auch was die Journey selbst anlegt, verschwindet in `afterEach`. */
    track: (path) => created.add(path),
    /** Ersetzt eine Methode des Ports `ShellHost` bis zum Ende der Journey. */
    async mockShell(method) {
      const mock = await host.mockShell(method)
      mocks.push(mock)
      return mock
    },
    /** Ersetzt einen Dialog des Systems (`message`, `chooseFolder`) bis zum Ende der Journey. */
    async mockDialog(method) {
      const mock = await host.mockDialog(method)
      mocks.push(mock)
      return mock
    },
    /** Ändert die Größe des Inhalts im Fenster bis zum Ende der Journey. */
    async resizeContent(width, height) {
      windowSize ??= await host.window.size({ containing: projectName })
      await host.window.resizeContent(projectName, width, height)
    },
    /** `release` läuft in `afterEach`, vor dem Löschen der Dateien. */
    releaseAfter: (release) => releases.push(release)
  }
}
