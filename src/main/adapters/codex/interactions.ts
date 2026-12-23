/**
 * Der Server `minimap-interactions` für Codex (agent-driven-interactions/41, Q6): derselbe Vertrag wie für Claude,
 * nur ein anderer Weg in den Lauf. Codex hält einen App-Server je Unterhaltung; die Server eines Threads stehen
 * im `config` von `thread/start` und `thread/resume` (Spike design-studio/06, Codex 0.175.0). Darum gilt ein Grant
 * hier je App-Server-Instanz, nicht je Zug: vor `thread/start` oder nach dem Anspruch auf den Thread vorbereitet,
 * mit dem Ende der Instanz oder der Unterhaltung entzogen.
 *
 * Die Fähigkeit bietet nur ein separat qualifizierter Server an (`offered`, wie Schreib- und Freigabeprofil); die
 * echte Erkennung setzt das nie. Ticket 25 wies den Weg mit der echten `codex`-CLI 0.175.0 in einem isolierten
 * `CODEX_HOME` ohne Modell nach (`.scratch/agent-driven-interactions/research/spikes/25-codex/`); der Modellzug
 * selbst braucht eine Anmeldung und ist offen. Bestätigt ist sie erst, wenn `mcpServerStatus/list` den Server mit
 * genau seinen Werkzeugen nennt; sonst nicht unterstützt, und das Token endet sofort (`report`). Der Status wird nur
 * mit `serverName` und erst nach dem Binden gefragt: Eine frühe Abfrage ohne Namen startete in Spike 06 einen
 * zweiten Serverprozess; nach dem Binden startete sie in Ticket 25 keinen, nannte aber auch die Server des Profils.
 *
 * Form von `config` und Statusantwort wie im Spike (`spikes/design-studio-06/codex-app-server.mjs`, Beleg
 * `evidence/codex-app-server.json`, Commit b31c2e377): `config.mcp_servers.<Name>` verschachtelt, der Status mit
 * `detail: 'toolsAndAuthOnly'`, je Server `name`, `runtimeStatus` und `tools` als Objekt nach Werkzeugnamen.
 */
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { INTERACTIONS_SERVER, isInteractionTool } from '../../../shared/interactions/mcp'
import { codexThreadConfig } from '../../../shared/cli-calls/codex'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { InteractionLaunch, InteractionServerOutcome, PreparedInteractions } from '../../ports/interaction-launch'
import type { Rpc } from './rpc'

type Support = NonNullable<NativeCapabilities['features']['interactions']>

/** Wer über diesen Adapter aufruft; Empfänger und Besitz heißen `codex:<Session>`. */
const CODEX_PRINCIPAL = 'codex'

/**
 * Bietet dieser Server die Fähigkeit an? Nur ein separat qualifizierter (`interactions`, wie Schreib- und
 * Freigabeprofil) in der qualifizierten Version; die echte Erkennung setzt das Flag nicht, solange der Modellzug unbelegt ist (Ticket 25).
 */
export const offeredBy = (server: { interactions?: boolean; version: string }, qualified: string): boolean =>
  server.interactions === true && server.version === qualified

const serverEntry = v.looseObject({
  name: v.string(),
  runtimeStatus: v.optional(v.string()),
  tools: v.optional(v.record(v.string(), v.unknown()), {})
})
const serverStatus = v.object({ data: v.array(serverEntry) })

/**
 * Was der Thread über den Server meldet: `connected` nur mit genau einem verbundenen Eintrag und ausschließlich
 * bekannten Werkzeugen; ohne Eintrag oder nicht verbunden `missing`; eine Abweisung oder unlesbare Antwort `refused`.
 */
export async function serverOutcome(rpc: Pick<Rpc, 'call'>, threadId: string): Promise<InteractionServerOutcome> {
  const params = { threadId, serverName: INTERACTIONS_SERVER, detail: 'toolsAndAuthOnly' }
  const reply = await rpc.call('mcpServerStatus/list', params, true)
  if ('reason' in reply) return 'refused'
  const parsed = v.safeParse(serverStatus, reply.value)
  if (!parsed.success) return 'refused'
  const own = parsed.output.data.filter((server) => server.name === INTERACTIONS_SERVER)
  const [entry] = own
  if (own.length !== 1 || entry?.runtimeStatus !== 'connected') return 'missing'
  const tools = Object.keys(entry.tools)
  return tools.length > 0 && tools.every(isInteractionTool) ? 'connected' : 'missing'
}

/**
 * Die Fähigkeit: nicht angeboten oder ohne Server im letzten Thread nicht unterstützt; angeboten unbestätigt, bis
 * der Status den Server nennt.
 */
export function interactionsSupport(offered: boolean, outcome: InteractionServerOutcome | undefined): Support {
  if (!offered || (outcome !== undefined && outcome !== 'connected')) return 'unsupported'
  return outcome === 'connected' ? 'confirmed' : 'unconfirmed'
}

/** Der Server einer Unterhaltung: ein Grant je App-Server-Instanz, entzogen bei neuem Start und am Ende. */
export function codexInteractions(launch: InteractionLaunch | undefined, cwd: AbsolutePath, sessionId: SessionId) {
  let prepared: PreparedInteractions | undefined
  let outcome: InteractionServerOutcome | undefined
  /** Zählt die Entzüge: Endet die Unterhaltung, während eine Vorbereitung läuft, gilt deren Grant nicht mehr. */
  let releases = 0

  async function release() {
    releases++
    const previous = prepared
    prepared = undefined
    await previous?.release()
  }

  return {
    /** Die Fähigkeit dieser Unterhaltung, gemessen am letzten Thread. */
    support: (offered: boolean) => interactionsSupport(offered && !!launch, outcome),
    /**
     * Unmittelbar vor `thread/start` oder nach dem Anspruch auf den Thread, vor `thread/resume`: entzieht den Grant
     * einer früheren Instanz und gibt das `config` für diese, falls die Umgebung den Server bekommt.
     */
    async config(offered: boolean): Promise<Record<string, unknown> | undefined> {
      await release()
      outcome = undefined
      if (!offered || !launch) return undefined
      const asked = releases
      const next = await launch.prepare({ cwd, sessionId, runId: randomUUID(), principal: CODEX_PRINCIPAL })
      if (asked !== releases) {
        await next?.release()
        return undefined
      }
      prepared = next
      return next && codexThreadConfig(next.servers, cwd)
    },
    /** Nach dem Binden: fragt den Status und entzieht das Token, wenn der Thread den Server nicht bekam. */
    async confirm(rpc: Pick<Rpc, 'call'>, threadId: string): Promise<void> {
      const current = prepared
      if (!current) return
      const seen = await serverOutcome(rpc, threadId)
      if (current !== prepared) return
      outcome = seen
      current.report?.(seen)
    },
    release
  }
}
