/**
 * Das Gateway der Werkzeuge „extensions“ der Erweiterungs-Entwicklung (erweiterungen/17, Q35, Q36; in die Erweiterung
 * gezogen in erweiterungen/32). Es gehört dem Bereich der Erweiterung: Ist sie aus, gibt es keinen Grant und keine
 * Pipe, und keine Session bekommt den Werkzeugsatz.
 *
 * - **Grant:** Startet eine Session mit dem Werkzeugsatz (Vorlage „Neue Erweiterung“ oder Freigabe des Nutzers für
 *   diese Session, erweiterungen/13), bekommt sie einen Grant für genau eine Erweiterung: ihren Ordner
 *   (`.minimap/extensions/<id>/` der Umgebung oder `userData/extensions/<id>/`). Zwei Dateien unter den Nutzerdaten:
 *   die für `--mcp-config` (Server, Ordner, Pfad der zweiten) und die des Grants (Pipe und Token dieses Laufs).
 *   Grants stehen in `extension-tools.json`; öffnet ein Fenster ihren Ordner, schreibt `resume` beide Dateien neu,
 *   mit neuem Token. Ein altes Token gilt nicht mehr.
 * - **Fragen:** Je Verbindung eine Zeile `{ token, op }`; die Antwort geben die Regeln des Kerns
 *   (`../extension-tool-answers.ts`), mit dem Grant dieses Tokens.
 * - **Abschalten** (`close`): Läuft die App weiter, steht in jeder Datei eines Grants `{ off: true }`, und der
 *   MCP-Prozess antwortet `switched-off`. Beim Beenden bleiben die Dateien; die tote Pipe heißt `app-not-running`.
 *
 * Vertrauen setzt das Gateway nie (Q7, Q36). Es startet keine Session und schreibt in kein Terminal.
 */
import { randomBytes } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../../shared/brands'
import {
  extensionToolsMcpConfig,
  gatewayRequestSchema,
  SWITCHED_OFF_GRANT,
  type ExtensionTarget,
  type ExtensionToolAnswer
} from '../../../../shared/extension-tools/tools'
import type { ExtensionProfile } from '../../../ports/extension-profile'
import type { StudioPipeListener, LocalToolHost } from '../../../ports/studio-tool'
import type { ExtensionToolAnswers, StoredGrant } from '../extension-tool-answers'

interface Options {
  /** Pipe und Dateien (`extensionToolsHost`); ohne bekommt keine Session den Server. */
  host: LocalToolHost | undefined
  /** Die Grants (`extension-tools.json`). */
  extensionProfile: Pick<ExtensionProfile, 'grants' | 'grant'>
  /** Die Regeln des Kerns für jede Frage. */
  answers: Pick<ExtensionToolAnswers, 'answer' | 'folderOf' | 'keyOf'>
  /** Ob die App gerade endet: Dann bleiben die Dateien der Grants, wie sie sind. */
  quitting(): boolean
  /** Nur im Test ersetzt: 32 Zufallsbytes. */
  token?: () => string
}

export interface ToolsGateway {
  /** Gibt einer Session, die `target` baut, die Datei für `--mcp-config`; ohne Server `undefined`. */
  start(environment: AbsolutePath, target: ExtensionTarget): Promise<{ config: string } | undefined>
  /** Ein Ordner ist offen: Jeder gespeicherte Grant dort bekommt die Pipe und ein Token dieses Laufs. */
  resume(environment: AbsolutePath): Promise<void>
  /** Die Erweiterung endet: Pipe zu und, solange die App weiterläuft, `{ off: true }` in jede Datei eines Grants. */
  close(): Promise<void>
}

export function createToolsGateway(options: Options): ToolsGateway {
  const { host, extensionProfile, answers } = options
  const token = options.token ?? (() => randomBytes(32).toString('hex'))
  /** Token dieses Laufs → Grant. */
  const byToken = new Map<string, StoredGrant>()
  let listening: Promise<StudioPipeListener | undefined> | undefined

  const stored = () => extensionProfile.grants()

  async function answer(message: unknown): Promise<ExtensionToolAnswer> {
    const read = v.safeParse(gatewayRequestSchema, message)
    if (!read.success) return { reason: 'invalid-input' }
    const grant = byToken.get(read.output.token)
    if (!grant) return { reason: 'not-granted' }
    return answers.answer(grant, read.output.op, read.output.since)
  }

  function listen(): Promise<StudioPipeListener | undefined> {
    listening ??= (async () => {
      const listener = await host?.listen(() => ({ receive: answer, closed: () => {} }))
      return listener && 'address' in listener ? listener : undefined
    })()
    return listening
  }

  /** Schreibt beide Dateien eines Grants mit neuem Token; `undefined`, wenn es nicht geht. */
  async function issue(key: string, grant: StoredGrant): Promise<string | undefined> {
    const server = host?.server
    const listener = await listen()
    if (!host || !server || !listener) return undefined
    const fresh = token()
    const grantFile = await host.writeConfig(
      `${key}-grant`,
      `${JSON.stringify({ address: listener.address, token: fresh })}\n`
    )
    if (typeof grantFile !== 'string') return undefined
    const config = await host.writeConfig(key, extensionToolsMcpConfig(server, answers.folderOf(grant), grantFile))
    if (typeof config !== 'string') return undefined
    for (const [old, known] of byToken) if (answers.keyOf(known) === key) byToken.delete(old)
    byToken.set(fresh, grant)
    return config
  }

  return {
    async start(environment, target) {
      if (!host?.server) return undefined
      const grant = { environment, target }
      const key = answers.keyOf(grant)
      const config = await issue(key, grant)
      if (!config) return undefined
      if ('reason' in extensionProfile.grant(key, grant)) return undefined
      return { config }
    },
    async resume(environment) {
      if (!host?.server) return
      for (const [key, grant] of Object.entries(stored()))
        if (grant.environment === environment) await issue(key, grant)
    },
    async close() {
      const listener = await listening
      listener?.dispose()
      byToken.clear()
      // Beim Beenden sagt die tote Pipe `app-not-running`; nur abgeschaltet heißt es `switched-off` (erweiterungen/32).
      if (!host || options.quitting()) return
      for (const key of Object.keys(stored())) await host.writeConfig(`${key}-grant`, SWITCHED_OFF_GRANT)
    }
  }
}
