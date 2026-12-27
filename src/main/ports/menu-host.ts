/**
 * Port „Menüs“ (architecture/93): das Menü der App und Kontextmenüs. Ein
 * Kontextmenü ist eine Liste von Einträgen (Daten); heraus kommt die Kennung
 * der Wahl. Das Menü der App baut die Umsetzung aus dem Register, `MenuActions`
 * und `MenuState` für ihr System.
 * Umgesetzt in `adapters/electron/menus.ts`.
 */
import type { AppSubmenu, MainCommandId, RunnableCommandId, WindowCommandId } from '../../shared/app-menu-commands'
import type { AbsolutePath } from '../../shared/brands'
import type { Language, LanguageSetting, Messages } from '../../shared/i18n'
import type { WindowConnection } from './connection'

/** Ein Eintrag eines Kontextmenüs. `separated`: ein Strich davor. */
export interface PopupEntry<Id extends string = string> {
  id: Id
  label: string
  enabled: boolean
  separated?: boolean
}

/** Wo ein Befehl des App-Menüs gewählt wurde. */
export interface MenuContext {
  /** Die Seite des Fensters, in dem geklickt wurde, nicht das Fenster (architecture/61); `null`: kein Fenster der App. */
  page: WindowConnection | null
  /** Bei einem Eintrag mit Häkchen: der neue Stand, den Electron schon gesetzt hat. */
  checked: boolean
}

/**
 * Was ein Eintrag des App-Menüs auslöst. Welcher Befehl ans Fenster geht und
 * welchen der Hauptprozess ausführt, sagt das Register (`window` in
 * `shared/app-menu-commands.ts`, app-rahmen/49); die Umsetzung ordnet nichts einzeln zu.
 */
export interface MenuActions {
  /** Ein Befehl mit `window: true`: geht an das Fenster, in dem gewählt wurde. */
  toWindow(context: MenuContext, id: WindowCommandId): void
  /** Ein Befehl, den der Hauptprozess ausführt (Tabelle in `menu/menu.ts`). */
  run(context: MenuContext, id: MainCommandId): void
  setLanguage(setting: LanguageSetting): void
  /** Ein Befehl einer Nutzer-Erweiterung (`<id>.<befehl>`, erweiterungen/28): geht an das Fenster, in dem gewählt wurde. */
  toUser?(context: MenuContext, id: string): void
}

/**
 * Ein Befehl einer Nutzer-Erweiterung im App-Menü (erweiterungen/28): Titel aus ihrem Katalog, die geltende Taste
 * als Accelerator dieses Systems. Das Fenster fängt die Taste ab; das Menü zeigt sie nur.
 */
export interface UserMenuEntry {
  /** `<id>.<befehl>`. */
  id: string
  label: string
  accelerator?: string
  menu: AppSubmenu
  section: string
  /** Vor diesem Befehl des Kerns im selben Untermenü; sonst am Ende. */
  before?: string
}

/**
 * Ein Befehl des App-Menüs, gewählt in der Suche eines Fensters (`app.runCommand`, suche/02).
 * Er läuft wie aus dem Menü: nur, wenn er für dieses Fenster gerade wählbar ist.
 */
export interface AppCommands {
  run(page: WindowConnection, id: RunnableCommandId): void
  /** Läuft gerade eine Aufzeichnung? Danach bietet die Suche „starten“ oder „beenden“ an. */
  recording(): boolean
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
  /** Die Befehle der Nutzer-Erweiterungen des Fensters vorn (erweiterungen/28). */
  user?: readonly UserMenuEntry[]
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
  popup<Id extends string>(
    page: Pick<WindowConnection, 'pageId'>,
    entries: readonly PopupEntry<Id>[]
  ): Promise<Id | undefined>
  /** Setzt das Menü der App, neu bei jedem Aufruf (etwa nach einem Wechsel der Sprache). */
  setAppMenu(actions: MenuActions, state: MenuState): void
  /** Schaltet einen Eintrag des App-Menüs nach seiner Kennung; ohne Eintrag geschieht nichts. */
  setEnabled(id: string, enabled: boolean): void
  /** Setzt das Häkchen eines Eintrags des App-Menüs; ohne Eintrag geschieht nichts. */
  setChecked(id: string, checked: boolean): void
  /** Das App-Menü als Popup an einer Stelle der Seite: ☰ oder Alt allein (app-rahmen/28). Unter macOS nichts. */
  popupAppMenu(page: Pick<WindowConnection, 'pageId'>, point: PagePoint): void
}

/** Die Befehle der Nutzer-Erweiterungen für das App-Menü (erweiterungen/28, `createUserMenu`). */
export interface UserCommands {
  /** Die Einträge für das Fenster vorn mit dem Ordner `environment`, in der Folge des Registers. */
  commands(environment: AbsolutePath | undefined, language: Language): readonly UserMenuEntry[]
  /** Etwas, das die Einträge ändern kann (Lesung, Vertrauen, Schalter, Fehlschlag, Neuladen). */
  onChanged(listener: () => void): () => void
}
