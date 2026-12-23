/**
 * Der Name eines Halters für das Fenster des Zugriffs (agenten-zugriff/15, 17): ein Client heißt, wie der Nutzer sein
 * Client-Token nannte. Rein, über die Liste der Client-Tokens. Ein widerrufenes oder unbekanntes Token und jeder
 * Agent bekommen den Namen aus `fallback` (im Zusammenbau `holderId`).
 */
import type { AccessHolder, ClientId } from '../../shared/agent-api/caller'
import type { ClientTokenEntry } from './callers-client-tokens'

/** Der Name, den der Nutzer dem Client gab, oder `undefined`, wenn die Liste ihn nicht kennt. */
export function clientNameOf(entries: readonly Pick<ClientTokenEntry, 'clientId' | 'name'>[], clientId: ClientId) {
  return entries.find((entry) => entry.clientId === clientId)?.name
}

/** `nameOf` für `composeAccess`: liest die Liste bei jedem Aufruf, damit ein neues Token sofort seinen Namen hat. */
export function holderNameOf(
  entries: () => readonly Pick<ClientTokenEntry, 'clientId' | 'name'>[],
  fallback: (holder: AccessHolder) => string
): (holder: AccessHolder) => string {
  return (holder) => (holder.kind === 'client' && clientNameOf(entries(), holder.clientId)) || fallback(holder)
}
