/**
 * Die Statuswörter der Haupt-Teile (erweiterungen/28, Entscheidungen 6 und 7): je Instanz (`<id>` oder `<id>.<scope>`)
 * das zuletzt gesetzte Wort. Es gilt nur ein Wort, das das Manifest der laufenden Instanz unter
 * `contributes.status.words` nennt; ein anderes fällt still weg (der Client prüft schon vor dem Senden). Endet die
 * Instanz (abgeschaltet, abgestürzt, Ordner zu, neu geladen, ein neuer Host), geht ihr Wort mit ihr; die Fenster
 * erfahren beides über `user-extensions.status`, ein später geöffnetes liest es aus `user-extensions.list`.
 */
import { userExtensions } from '../../../shared/contract/user-extensions'
import type { Broadcast } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { ExtensionHost } from './extension-host'
import type { MainPart } from './user-extensions'

interface ExtensionStatus extends Disposable {
  /** Das Wort des Haupt-Teils der Instanz `key`; `null` nimmt es weg. */
  set(key: string, word: string | null): void
  /** Das gesetzte Wort der Instanz, sonst `undefined`. */
  wordOf(key: string): string | undefined
}

export function createExtensionStatus(
  host: Pick<ExtensionHost, 'onParts'>,
  broadcast: Pick<{ broadcast: Broadcast }, 'broadcast'>['broadcast']
): ExtensionStatus {
  const words = new Map<string, string>()
  let running: readonly MainPart[] = []
  const clear = (key: string) => {
    if (words.delete(key)) broadcast(userExtensions.status, { key, word: null })
  }
  // Jeder Wechsel der laufenden Menge, auch der Neustart des Hosts (erst leer, dann neu): Ein Wort überlebt ihn nie.
  const watched = host.onParts((parts) => {
    const before = running
    running = parts
    for (const { key, code } of before) if (!parts.some((one) => one.key === key && one.code === code)) clear(key)
    if (parts.length === 0) for (const key of [...words.keys()]) clear(key)
  })
  return {
    set(key, word) {
      const part = running.find((one) => one.key === key)
      if (!part) return
      if (word === null) return clear(key)
      if (!(part.manifest.contributes.status?.words ?? []).includes(word) || words.get(key) === word) return
      words.set(key, word)
      broadcast(userExtensions.status, { key, word })
    },
    wordOf: (key) => words.get(key),
    dispose: () => watched.dispose()
  }
}
