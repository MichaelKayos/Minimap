/** Der ganze Vertrag zwischen Oberfläche und Hauptprozess, je Bereich. */
import type { HostInfo } from '../host'
import type { TerminalData } from '../terminal'
import { app } from './app'
import type { ApiOf } from './define'
import { environments } from './environments'
import { explorer } from './explorer'
import { newSession } from './new-session'
import { preview } from './preview'
import { search } from './search'
import { sessions } from './sessions'
import { terminal } from './terminal'

export const contract = { app, environments, sessions, newSession, terminal, explorer, preview, search }

/** Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. */
export type MinimapApi = { readonly [K in keyof typeof contract]: ApiOf<(typeof contract)[K]> } & {
  /** Das System, auf dem die App läuft. Steht beim Laden fest. */
  readonly host: HostInfo
  readonly terminal: {
    /**
     * Meldet nur die Ausgabe dieser Session. Das Preload-Skript ordnet sie zu,
     * bevor sie in die Oberfläche geht.
     */
    onData(sessionId: string, listener: (output: TerminalData) => void): () => void
  }
}
