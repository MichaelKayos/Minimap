/**
 * Port „Menüs“ (technik/169): das Menü der App und Kontextmenüs. Ein
 * Kontextmenü ist eine Liste von Einträgen (Daten); heraus kommt die Kennung
 * der Wahl. Das Menü der App baut die Umsetzung aus `MenuActions` und
 * `MenuState` für ihr System, eine Aktion je Eintrag (bis Paket 3.1).
 * Umgesetzt in `adapters/electron/menus.ts`.
 */
import type { GoCommand } from '../../shared/contract/go'
import type { LanguageSetting, Messages } from '../../shared/i18n'
import type { ZoomStep } from './app-windows'
import type { Page } from './page'

/** Ein Eintrag eines Kontextmenüs. `separated`: ein Strich davor. */
export interface PopupEntry<Id extends string = string> {
  id: Id
  label: string
  enabled: boolean
  separated?: boolean
}

/**
 * Die Befehle des App-Menüs bekommen die Seite des Fensters, in dem geklickt
 * wurde, nicht das Fenster (technik/118); `null`: kein Fenster der App.
 */
export interface MenuActions {
  newSession(page: Page | null): void
  newSessionDialog(page: Page | null): void
  /** „Neues Terminal“ (terminal/46): Das Fenster öffnet eine Shell. */
  newTerminal(page: Page | null): void
  fileSearch(page: Page | null): void
  openFolder(page: Page | null): void
  /** „Projekt einrichten …“ geht an das Fenster der Umgebung (setup-onboarding/01). */
  setup(page: Page | null): void
  /** „Speichern“ geht an die Vorschau des Fensters. */
  save(page: Page | null): void
  /** Der Schalter „Automatisch speichern“ gilt für die ganze App. */
  setAutoSave(on: boolean): void
  /** „Ansicht → Seitenleiste“: Das Fenster vorn klappt sie ein oder aus, im schmalen Fenster öffnet es die Schublade. */
  toggleSidebar(page: Page | null): void
  /** Die Befehle unter „Gehe zu“ gehen an das Fenster der Umgebung. */
  go(page: Page | null, command: GoCommand): void
  startPage(): void
  startDiagnostics(): void
  stopDiagnostics(): void
  openDiagnosticFolder(): void
  /** „Über Minimap“ unter Windows: die Versionen von Minimap, Electron und `claude`. */
  about(page: Page | null): void
  openLogFolder(): void
  setLanguage(setting: LanguageSetting): void
  /**
   * Vergrößern, Verkleinern, Originalgröße. Nicht über die Rollen von Electron:
   * Nach dem Zoomen müssen die Fensterknöpfe mitgehen (app-rahmen/28).
   */
  zoom(page: Page | null, step: ZoomStep): void
}

/** Was das Menü außer den Befehlen braucht. */
export interface MenuState {
  messages: Messages
  language: LanguageSetting
  /** Eine Aufzeichnung läuft: „Aufzeichnung speichern“ ist an, „starten“ aus. */
  recording: boolean
  /** Das Fenster vorn zeigt eine Umgebung; sonst sind ihre Einträge aus. */
  inEnvironment: boolean
  /** Paketiert gibt es kein „Neu laden“ und keine Entwicklerwerkzeuge (L9). */
  packaged: boolean
  /** „Automatisch speichern“ ist an. */
  autoSave: boolean
  /** Die Seitenleiste ist eingeklappt: „Seitenleiste“ unter „Ansicht“ ist ohne Häkchen. */
  sidebarCollapsed: boolean
}

/** Eine Stelle in der Seite, in CSS-Pixeln. */
export interface PagePoint {
  x: number
  y: number
}

export interface MenuHost {
  /**
   * Zeigt ein Kontextmenü im Fenster der Seite und gibt die Kennung der Wahl.
   * `undefined`: Die Seite hat kein Fenster. Schließt das Menü ohne Wahl, bleibt
   * das Versprechen offen; Electron meldet das Schließen je System vor oder nach
   * dem Klick.
   */
  popup<Id extends string>(page: Pick<Page, 'id'>, entries: readonly PopupEntry<Id>[]): Promise<Id | undefined>
  /** Setzt das Menü der App, neu bei jedem Aufruf (etwa nach einem Wechsel der Sprache). */
  setAppMenu(actions: MenuActions, state: MenuState): void
  /** Schaltet einen Eintrag des App-Menüs nach seiner Kennung; ohne Eintrag geschieht nichts. */
  setEnabled(id: string, enabled: boolean): void
  /** Setzt das Häkchen eines Eintrags des App-Menüs; ohne Eintrag geschieht nichts. */
  setChecked(id: string, checked: boolean): void
  /** Das App-Menü als Popup an einer Stelle der Seite: ☰ oder Alt allein (app-rahmen/28). Unter macOS nichts. */
  popupAppMenu(page: Pick<Page, 'id'>, point: PagePoint): void
}
