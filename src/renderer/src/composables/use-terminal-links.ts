import { ref } from 'vue'
import type { IBuffer, IBufferRange } from '@xterm/xterm'
import { api } from '../app/api'
import { openFileUri, type FileLinkSetup } from '../terminal/file-links'
import { linkKindOf, linkNamesTarget, textInRange } from '../terminal/terminal-links'

/**
 * Links im Terminal einer Session: die Adressen (Web-Links) und die Links, die
 * das Programm selbst ausgibt (OSC 8), mit dem echten Ziel an der Maus und der
 * Rückfrage, wenn ihr Text ein anderes Ziel nennt (A2). `answered`: Die
 * Rückfrage ist weg, das Terminal darf die Tastatur wieder nehmen.
 */
export function useTerminalLinks(buffer: () => IBuffer, fileLinks: FileLinkSetup, answered: () => void) {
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
   * System; jede andere Art von Adresse tut nichts (terminal/59).
   */
  function activateLink(event: MouseEvent, uri: string, range: IBufferRange): void {
    linkTip.value = undefined
    const kind = linkKindOf(uri)
    if (kind === 'file') return void openFileUri(fileLinks, uri)
    if (kind !== 'web') return
    const text = textInRange(buffer(), range)
    if (linkNamesTarget(text, uri)) openLink(event, uri)
    else linkQuestion.value = { uri, text }
  }

  /** Nur Web-Links nennen ihr Ziel; ein Dateilink zeigt keinen Tooltip. */
  function hoverLink(event: MouseEvent, uri: string): void {
    if (linkKindOf(uri) === 'web') linkTip.value = { uri, x: event.clientX, y: event.clientY }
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
