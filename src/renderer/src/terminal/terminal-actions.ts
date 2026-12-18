import type { OutputOf } from '../../../shared/contract/define'
import type { clipboard } from '../../../shared/contract/clipboard'
import { pasteStepOf } from './clipboard-paste'
import type { TerminalAction } from './terminal-keys'

/** Strg+V und der Rechtsklick: was die Art erlaubt und was sie mit dem Inhalt der Zwischenablage tut. */
export interface TerminalPaste {
  /** Ob Einfügen jetzt gilt (Feld, Tastatur, kein Overlay, das Terminal läuft). */
  allowed(): boolean
  /** Der Wunsch nach der Tastatur, solange die Zwischenablage gelesen wird; das Ergebnis sagt, ob er noch gilt. */
  intent(): () => boolean
  insert(text: string): void
  /** Die Tasten, mit denen das Programm ein Bild selbst aus der Zwischenablage liest; ohne Angabe kein Bild. */
  imageKey?: string | undefined
  /** Nichts Passendes in der Zwischenablage. */
  notice?(): void
}

export interface TerminalActions {
  /** Das Terminal gehört noch zu dieser Hülle; sonst tut keine Taste etwas. */
  alive(): boolean
  /** Ob der Rechtsklick dem Terminal gehört. */
  menuAllowed(): boolean
  clipboard: TerminalPaste
}

/** Was eine Aktion braucht: die PTY, die Markierung des Terminals und die Zwischenablage. */
interface ActionServices {
  /** Eingabe an die PTY. */
  write(data: string): void
  selection(): string
  clearSelection(): void
  copy(text: string): void
  readPaste(): Promise<OutputOf<typeof clipboard.readPaste>>
}

/**
 * Was eine eigene Taste oder der Rechtsklick tut (terminal/79, aus `use-terminal-view.ts`
 * gezogen in infrastructure/27): Zeichen senden, die Markierung kopieren und aufheben oder
 * einfügen. Einfügen gilt nur, solange die Art es erlaubt und der Fokuswunsch von vor dem Lesen
 * der Zwischenablage noch gilt; ein Bild bekommt das Programm als seine Taste.
 */
export function terminalActionRunner(services: ActionServices) {
  async function paste(clipboard: TerminalPaste): Promise<void> {
    const stillWanted = clipboard.intent()
    const content = await services.readPaste()
    if (!stillWanted()) return
    const step = pasteStepOf(content, clipboard.imageKey)
    if (step.kind === 'insert') clipboard.insert(step.text)
    else if (step.kind === 'image') services.write(step.data)
    else clipboard.notice?.()
  }

  return async function perform(action: TerminalAction, { alive, clipboard }: TerminalActions): Promise<void> {
    if (!alive()) return
    if (action.kind === 'send') return services.write(action.data)
    if (action.kind === 'copy') {
      services.copy(services.selection())
      return services.clearSelection()
    }
    if (action.kind === 'paste' && clipboard.allowed()) await paste(clipboard)
  }
}

/**
 * Ob Strg+V und der Rechtsklick jetzt einfügen, für Session und Shell gleich: im Feld, das die
 * Tastatur hat, ohne Overlay darüber und solange das Terminal läuft.
 */
export function pasteAllowed(state: { fullscreen: boolean; hasKeys: boolean; covered: boolean; running: boolean }) {
  return state.fullscreen && state.hasKeys && !state.covered && state.running
}
