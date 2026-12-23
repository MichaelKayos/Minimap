import { ref } from 'vue'
import type { IBuffer, IBufferRange } from '@xterm/xterm'
import { api } from '../app/api'
import { openFileUri, type FileLinkSetup } from '../terminal/file-links'
import { linkActivation, linkTipAt, textInRange } from '../terminal/terminal-links'

/**
 * Links im Terminal einer Session: die Adressen (Web-Links) und die Links, die
 * das Programm selbst ausgibt (OSC 8), mit dem echten Ziel an der Maus und der
 * Rückfrage, wenn ihr Text ein anderes Ziel nennt (A2). `answered`: Die
 * Rückfrage ist weg, das Terminal darf die Tastatur wieder nehmen. `internal`
 * öffnet einen Verweis in die App (`minimap:`, agent-driven-interactions/34).
 */
export function useTerminalLinks(
  buffer: () => IBuffer,
  fileLinks: FileLinkSetup,
  answered: () => void,
  internal: (uri: string) => void = () => {}
) {
  /** Das echte Ziel des Links unter der Maus (A2). */
  const linkTip = ref<{ uri: string; x: number; y: number }>()
  /** Ein Link, dessen Text ein anderes Ziel nennt, wartet auf die Rückfrage. */
  const linkQuestion = ref<{ uri: string; text: string }>()

  /** Der Hauptprozess lässt nur den Browser öffnen, kein Fenster der App, und prüft die Adresse. */
  function openLink(_event: MouseEvent, uri: string): void {
    api.app.openExternal({ url: uri })
  }

  /**
   * Ein Link, den das Programm selbst ausgibt (OSC 8). Sein Text kann ein anderes
   * Ziel nennen; dann fragt die App mit der vollen Adresse (A2). Eine Datei
   * (`file://`) öffnet wie ein Dateipfad in der App oder gar nicht, nie im
   * System; ein Verweis in die App (`minimap:`) geht an `internal`; jede andere
   * Art von Adresse tut nichts (terminal/59).
   */
  function activateLink(event: MouseEvent, uri: string, range: IBufferRange): void {
    linkTip.value = undefined
    const action = linkActivation(uri, () => textInRange(buffer(), range))
    if (action.kind === 'file') void openFileUri(fileLinks, uri)
    else if (action.kind === 'internal') internal(uri)
    else if (action.kind === 'open') openLink(event, uri)
    else if (action.kind === 'ask') linkQuestion.value = { uri, text: action.text }
  }

  /** Nur Web-Links nennen ihr Ziel (`linkTipAt`). */
  function hoverLink(event: MouseEvent, uri: string): void {
    const tip = linkTipAt(uri, event.clientX, event.clientY)
    if (tip) linkTip.value = tip
  }

  function leaveLink(): void {
    linkTip.value = undefined
  }

  function answerLink(open: boolean): void {
    const question = linkQuestion.value
    linkQuestion.value = undefined
    if (open && question) api.app.openExternal({ url: question.uri })
    answered()
  }

  return { linkTip, linkQuestion, openLink, activateLink, hoverLink, leaveLink, answerLink }
}
