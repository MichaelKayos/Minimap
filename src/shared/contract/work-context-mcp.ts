/**
 * Vertrag des optionalen lokalen MCP-Zugangs (M15, Ticket 69; D18, D28, ADR 0029). Die Oberfläche
 * nennt nur eine Session ihres Fensters, eine Bindung und einen Stand; ob die Session ein Terminal
 * des Ordners ist und wer der Agent ist, entscheidet der Hauptprozess. Aktivieren erteilt keine
 * Rechte und übermittelt nichts; Rechte gibt erst eine Sessionfreigabe an eine verbundene Bindung.
 */
import * as v from 'valibot'
import { mcpBindingSchema } from '../work-contexts/mcp-access'
import { idSchema } from '../work-contexts/model'
import { event, none, request } from './define'
import { access, confirmedAt } from './work-contexts'

const session = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const binding = v.pipe(v.string(), v.uuid())
const bound = v.object({ value: mcpBindingSchema })

export const workContextMcp = {
  /** Die Bindungen des Ordners, auch beendete, mit Zustand. */
  bindings: request('work-context-mcp.bindings', { in: none, out: v.array(mcpBindingSchema), reads: true }),
  /** Ob dieser Build einen MCP-Prozess starten kann; seit dem Startschalter `--minimap-mcp-server` auch das Paket. */
  available: request('work-context-mcp.available', { in: none, out: v.boolean(), reads: true }),
  /**
   * Aktiviert den Zugang neu für eine Terminal-Session, die Minimap mit Zugang gestartet hat: neues
   * Token in ihrer Datei. Eine andere laufende Session bekommt ihn erst mit einem neuen Start.
   */
  activate: request('work-context-mcp.activate', {
    in: v.object({ session }),
    out: v.union([
      bound,
      v.object({ reason: v.picklist(['unavailable', 'not-terminal', 'needs-start', 'no-environment']) })
    ])
  }),
  /** Widerruft eine Bindung samt ihren Freigaben; der nächste Zugriff scheitert. */
  revoke: request('work-context-mcp.revoke', {
    in: v.object({ binding }),
    out: v.union([bound, v.object({ reason: v.picklist(['not-found', 'no-environment']) })])
  }),
  /** Eine Sessionfreigabe am Stand für eine verbundene Bindung. */
  grant: request('work-context-mcp.grant', {
    in: v.object({ id: idSchema, binding, use: v.picklist(['target', 'source']) }),
    out: access<{ grant: string }>(v.object({ grant: idSchema }))
  }),
  /** Die Bindungen eines Ordners haben sich geändert. */
  changed: event('work-context-mcp.changed', v.object(confirmedAt), { role: 'state' })
}
