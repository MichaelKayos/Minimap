/**
 * Eine Umgebung öffnen: Ordner prüfen, Fenster zeigen, Öffnen merken und das
 * Fenster schließen, von dem man kommt.
 */
import { constants } from 'node:fs'
import { access, realpath, stat } from 'node:fs/promises'
import type { RecentEnvironment } from '../../shared/environment'
import { absolutePath, type AbsolutePath } from '../../shared/brands'
import type { AppData } from '../ports/app-data'
import { detailOf, showNotice } from '../page/window-notice'
import type { DialogHost } from '../ports/host-dialog'
import { messages } from '../../shared/i18n/current'
import {
  forgetEnvironment,
  isRecentEnvironment,
  listRecentEnvironments,
  markMissing,
  rememberEnvironment,
  restoreEnvironment,
  toEnvironment,
  type RecentEntry,
  type StoredEntry
} from './recent-environments'
import type { Page } from '../ports/page'
import type { ClosePermission, OpenEnvironment, WindowRegistry } from '../ports/window-registry'

/**
 * Was nur die Fenster von Electron können (`windows.ts`): ein Umgebungs-Fenster
 * anlegen und der Startseite die Liste melden. Fenster anlegen gehört nicht zum
 * Fenster-Register (architecture/61).
 */
interface EnvironmentWindows {
  /** Öffnet das Fenster der Umgebung oder holt es nach vorn; `opened`: neu angelegt. */
  show(environment: OpenEnvironment): { page: Page; opened: boolean }
  /** Die Startseite zeigt die neue Liste, falls sie offen ist. */
  showRecent(environments: RecentEnvironment[]): void
}

/**
 * Ob es den Ordner einer Umgebung gibt, auch über einen Verweis. Er gehört zu
 * keiner Umgebung, darum nicht über den Datei-Port (architecture/54). Asynchron:
 * Ein Netzpfad, der nicht antwortet, hält so nichts an (reliability/10).
 */
async function isFolderNow(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

/** Was das Öffnen von außen braucht. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface EnvironmentOpenerParts {
  appData: AppData
  dialog: Pick<DialogHost, 'message' | 'chooseFolder'>
  registry: Pick<WindowRegistry, 'closePage' | 'environmentOf'>
  windows: EnvironmentWindows
  /** Fragt vor dem Wechsel nach laufenden Shells und Aufträgen, ohne sie schon zu beenden. */
  mayCloseShells(page: Page): Promise<ClosePermission | false>
}

/**
 * Das Öffnen von Umgebungen, einmal im Zusammenbau angelegt. Was eben aus der
 * Liste fiel und welche Ordnerauswahl läuft, gehört zu diesem Objekt.
 */
export function createEnvironmentOpener({
  appData,
  dialog,
  registry,
  windows,
  mayCloseShells
}: EnvironmentOpenerParts) {
  /** Die Pfade, deren Ordner beim letzten Prüfen fehlte. Die Liste entsteht ohne Warten, „fehlt“ kommt nach. */
  const missing = new Set<string>()

  /** Mit Hinweis an jedem Eintrag, dessen Ordner beim letzten Prüfen fehlte (U19). */
  function recentEnvironments(): RecentEntry[] {
    return markMissing(listRecentEnvironments(appData), (path) => !missing.has(path))
  }

  /** Prüft die Ordner der Liste und gibt der Startseite die Liste neu, wenn sich ein Hinweis ändert. */
  async function refreshMissing(): Promise<void> {
    const paths = listRecentEnvironments(appData).map((entry) => entry.path)
    const gone = new Set(
      (await Promise.all(paths.map(async (path) => ((await isFolderNow(path)) ? null : path)))).filter(
        (path) => path !== null
      )
    )
    if (gone.size === missing.size && [...gone].every((path) => missing.has(path))) return
    missing.clear()
    for (const path of gone) missing.add(path)
    windows.showRecent(recentEnvironments())
  }

  /** Eben entfernte Einträge mit ihrer Zeit, nach Pfad. Nur sie lassen sich zurückholen. */
  const forgotten = new Map<string, StoredEntry>()

  /** Nimmt die Umgebung aus der Liste. Die Startseite zeigt danach die neue Liste. */
  function forgetRecentEnvironment(path: string): void {
    const removed = forgetEnvironment(appData, path)
    missing.delete(path)
    if (removed) forgotten.set(removed.path, removed)
    windows.showRecent(recentEnvironments())
  }

  /**
   * Holt einen eben entfernten Eintrag zurück (U19). Pfad und Zeit kommen aus dem
   * Hauptprozess, nicht aus der Oberfläche: Sie kann so keinen fremden Pfad in die
   * Liste schreiben, den die App danach bei jedem Start prüft.
   */
  function restoreRecentEnvironment(entry: { path: string }): void {
    const removed = forgotten.get(entry.path)
    if (removed === undefined) return
    forgotten.delete(entry.path)
    restoreEnvironment(appData, removed)
    windows.showRecent(recentEnvironments())
  }

  /**
   * Öffnet einen Eintrag der Liste. Pfade, die nicht in der Liste stehen, öffnet
   * die Oberfläche nicht: Neue Ordner kommen nur über den Dialog. Fehlt sein Ordner
   * inzwischen, zeigt die Startseite das an der Karte, ohne System-Dialog (U19).
   */
  async function openRecentEnvironment(path: string, origin: Page | null): Promise<void> {
    if (!isRecentEnvironment(appData, path)) return
    if (!(await isFolderNow(path))) {
      missing.add(path)
      windows.showRecent(recentEnvironments())
      return
    }
    await openEnvironment(path, origin)
  }

  /**
   * Wie `openRecentEnvironment`, für den Umschalter der Titelzeile: Das fragende
   * Fenster bleibt offen. Fehlt der Ordner, sagt das ein Hinweis in ihm; die
   * Startseite ist ja nicht zu sehen.
   */
  async function openRecentEnvironmentBeside(path: string, origin: Page | null): Promise<void> {
    if (!isRecentEnvironment(appData, path)) return
    await openEnvironment(path, origin, { keepOrigin: true })
  }

  /** Als Hinweis im Fenster, solange es offen ist (U8); ohne Fenster als Dialog. */
  function showError(parent: Page | null, message: string, error: unknown): void {
    showNotice(dialog, parent, { message, detail: detailOf(error) })
  }

  /** Fenster, deren Rückfrage zu den Shells vor einem Wechsel noch aussteht, nach der `id` ihrer Seite. */
  const leaving = new Set<number>()

  /**
   * Schließt der Wechsel `origin`, fragt er vor dem Öffnen nach den Shells, in
   * denen ein Programm läuft (terminal/44, Entscheidung 18, entschieden
   * 2026-12-10): Ablehnen lässt alles, wie es war, ohne zweites Fenster. Ein
   * zweiter Klick, solange die Frage aussteht, tut nichts.
   */
  async function mayLeave(origin: Page, target: AbsolutePath): Promise<ClosePermission | false> {
    // Der Ordner des eigenen Fensters: Es bleibt, also fragt nichts.
    if (registry.environmentOf(origin)?.path === target) return true
    if (leaving.has(origin.id)) return false
    leaving.add(origin.id)
    try {
      return await mayCloseShells(origin)
    } finally {
      leaving.delete(origin.id)
    }
  }

  /**
   * `origin` ist das Fenster, von dem man kommt, die Startseite oder eine
   * Umgebung. Es schließt sich, sobald das Fenster der gewählten Umgebung da ist;
   * nach seinen Shells fragt es vorher (`mayLeave`). Seine Sessions laufen
   * weiter: Mit ihm enden nur seine `attach`-Prozesse.
   * Mit `keepOrigin` bleibt es offen und wird auch nicht gefragt (Umschalter der
   * Titelzeile, app-rahmen/29): Es schließt dann nichts, also fragt auch nichts.
   */
  async function openEnvironment(path: string, origin: Page | null, options?: { keepOrigin?: boolean }): Promise<void> {
    await showEnvironment(path, origin, options)
  }

  async function showEnvironment(
    path: string,
    origin: Page | null,
    { keepOrigin = false }: { keepOrigin?: boolean } = {}
  ) {
    let resolved: AbsolutePath
    try {
      // Ein Ordner hat so nur einen Pfad, auch wenn ein Verweis auf ihn zeigt.
      resolved = absolutePath(await realpath(path))
      if (!(await stat(resolved)).isDirectory()) throw new Error(messages().dialogs.environment.notAFolder(path))
      // Ohne diese Rechte bliebe der Explorer leer.
      await access(resolved, constants.R_OK | constants.X_OK)
    } catch (error) {
      showError(origin, messages().dialogs.environment.cannotOpen, error)
      return
    }
    const closesOrigin = !keepOrigin && origin !== null
    const permission = closesOrigin ? await mayLeave(origin, resolved) : true
    if (!permission) return
    // Ab hier ohne `await`: Zwei schnelle Klicks ergeben nur ein Fenster.
    const { page, opened } = windows.show(toEnvironment(resolved))
    // Der Ordner des eigenen Fensters: Es bleibt, wie es ist.
    if (page.id === origin?.id) return
    let notSaved: { error: unknown } | undefined
    if (opened) {
      try {
        rememberEnvironment(appData, resolved)
        missing.delete(resolved)
        windows.showRecent(recentEnvironments())
      } catch (error) {
        notSaved = { error }
      }
    }
    // Erst jetzt, wo das Ziel da ist. Ein Doppelklick kann es schon geschlossen haben.
    if (closesOrigin) registry.closePage(origin.id, permission)
    // An dem Fenster, das bleibt.
    if (notSaved) {
      showError(page, messages().dialogs.environment.notSaved, notSaved.error)
    }
    return { page, path: resolved }
  }

  /** Fenster, deren Ordnerauswahl noch läuft, nach der `id` ihrer Seite; `null` ohne Fenster. */
  const choosing = new Set<number | null>()

  /** Je Fenster gibt es nur eine Ordnerauswahl, auch nach einem Doppelklick. */
  async function withFolder<T>(origin: Page | null, open: (path: string) => Promise<T>) {
    const key = origin?.id ?? null
    if (choosing.has(key)) return
    choosing.add(key)
    try {
      const path = await dialog.chooseFolder(origin)
      return path ? await open(path) : null
    } finally {
      choosing.delete(key)
    }
  }

  async function chooseEnvironment(origin: Page | null, keepOrigin = false): Promise<void> {
    await withFolder(origin, (path) => openEnvironment(path, origin, { keepOrigin }))
  }

  /** Nur die Liste oder der Systemdialog bestimmt das Ziel. Bis zur Bestätigung bleibt die Startseite offen. */
  async function openForDraft(path: string | null, origin: Page) {
    const show = (chosen: string) => showEnvironment(chosen, origin, { keepOrigin: true })
    if (path === null) return withFolder(origin, show)
    if (isRecentEnvironment(appData, path)) return show(path)
    return undefined
  }
  /** Wie `chooseEnvironment`; das fragende Fenster bleibt offen (app-rahmen/29). */
  const chooseEnvironmentBeside = (origin: Page | null): Promise<void> => chooseEnvironment(origin, true)

  return {
    recentEnvironments,
    refreshMissing,
    forgetRecentEnvironment,
    restoreRecentEnvironment,
    openRecentEnvironment,
    openRecentEnvironmentBeside,
    openEnvironment,
    openForDraft,
    chooseEnvironment,
    chooseEnvironmentBeside
  }
}

/** Das Öffnen von Umgebungen, wie `createEnvironmentOpener` es anlegt. */
export type EnvironmentOpener = ReturnType<typeof createEnvironmentOpener>
