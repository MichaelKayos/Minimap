/**
 * Die Einträge des Rechtsklick-Menüs einer Datei oder eines Ordners, ohne
 * Electron: Was angeboten wird und was wählbar ist, folgt den Angaben der
 * Oberfläche; was ein Klick tut, gibt `context-menu.ts` hinein.
 */
import type { MenuItemConstructorOptions } from 'electron'
import type { Messages } from '../../shared/i18n'
import type { PlatformId } from '../ports/host-platform'

export interface EntryMenuOffer {
  /** „In Session einfügen“ ist wählbar. */
  canInsert: boolean
  /** „Rechts daneben öffnen“ und „Darunter öffnen“ sind wählbar. */
  canOpenBeside: boolean
  /**
   * „Neue Session mit Datei…“ steht im Menü (session-templates/08): nur bei
   * einer Datei im Explorer, die sich erwähnen lässt. Bei Ordnern fehlt der
   * Eintrag ganz.
   */
  newSession: boolean
  /** „Neue Session mit Datei…“ ist wählbar: erst, wenn Claude Code bereit ist (app-rahmen/32). */
  canStartSession?: boolean | undefined
  /** So viele markierte Dateien nimmt „Neue Session mit Datei…“ mit; ab zwei nennt der Eintrag ihre Zahl (session-templates/10). */
  newSessionFiles: number
  /**
   * Die Datei steht schon in einem Feld (app-rahmen/39): „Feld aktivieren“ steht im Menü, „Rechts daneben öffnen“ und
   * „Darunter öffnen“ sind aus.
   */
  inPane?: boolean | undefined
  /** „Im Standardprogramm öffnen“ ist wählbar: Es gibt ein Ziel in der Umgebung. */
  canOpenDefault: boolean
}

interface EntryMenuActions {
  insert(): void
  activate(): void
  newSession(): void
  openBeside(): void
  openBelow(): void
  openDefault(): void
  showInFolder(): void
  copyPath(): void
  delete(): void
}

export function entryMenuItems(
  text: Messages['dialogs']['entryMenu'],
  host: PlatformId,
  offer: EntryMenuOffer,
  actions: EntryMenuActions
): MenuItemConstructorOptions[] {
  return [
    // Was sich einfügen lässt und wohin, weiß die Oberfläche: Sie kennt das
    // Terminal und prüft beim Eintreffen der Wahl noch einmal.
    { label: text.insert, enabled: offer.canInsert, click: actions.insert },
    // Öffnet erst die Auswahl der Vorlagen, dann „Neue Session“: darum „…“.
    ...(offer.newSession
      ? [{
          label: offer.newSessionFiles > 1 ? text.newSessionFiles(offer.newSessionFiles) : text.newSession,
          enabled: offer.canStartSession ?? true,
          click: actions.newSession
        }]
      : []),
    // Der zweite Weg neben dem Ziehen an eine Randzone (U20): ein neues Feld neben dem aktiven (app-rahmen/38).
    ...(offer.inPane ? [{ label: text.activatePane, click: actions.activate }] : []),
    { label: text.openBeside, enabled: offer.canOpenBeside && !offer.inPane, click: actions.openBeside },
    { label: text.openBelow, enabled: offer.canOpenBeside && !offer.inPane, click: actions.openBelow },
    // Das Ziel eines Verweises nach außen öffnet die App nicht.
    { label: text.openDefault, enabled: offer.canOpenDefault, click: actions.openDefault },
    { label: text.showInFolder[host], click: actions.showInFolder },
    { label: text.copyPath, click: actions.copyPath },
    { type: 'separator' },
    // Für die ganze Auswahl, falls der Eintrag dazugehört: Das weiß die Oberfläche (dateien/24).
    { label: text.delete, click: actions.delete }
  ]
}
