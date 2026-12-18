/**
 * Port „Dialoge“: Meldungen, Ordnerwahl und der Fehler beim Start, wie der
 * Hauptprozess sie vom System braucht (architecture/47). Nur JSON und `Page`.
 * Umgesetzt in `adapters/electron/dialog.ts`; E2E reicht Fakes hinein.
 */
import type { Page } from './page'

interface DialogMessage {
  kind: 'info' | 'warning' | 'error' | 'question'
  message: string
  detail?: string
  buttons?: string[]
  defaultId?: number
  cancelId?: number
}

export interface DialogHost {
  /** Über dem Fenster der Seite, ohne Seite für sich. Das Ergebnis ist der gewählte Knopf. */
  message(page: Page | null, message: DialogMessage): Promise<number>
  /** Ein Ordner, auch ein neu angelegter. `null`: abgebrochen. */
  chooseFolder(page: Page | null): Promise<string | null>
  chooseExecutable?(page: Page): Promise<string | null>
  /** Der letzte Weg, etwa wenn die App nicht startet. */
  fatal(title: string, detail: string): void
}
