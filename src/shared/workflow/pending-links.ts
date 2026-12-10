/**
 * Verknüpfungen von Sessions mit Tickets, die nach dem Start scheiterten, je
 * Umgebung. Sie bleiben, bis sie gelingen oder verworfen werden: über ein
 * Neuladen des Fensters hinweg und für alle Fenster der Umgebung, nicht über
 * einen Neustart der App. Die Datei des Tickets ist die Wahrheit; das hier ist
 * nur die Erinnerung, es noch einmal zu versuchen.
 */
import type { PendingLink } from '../contract/workflow'
import type { SessionId } from '../brands'

/** So viele hält die App je Umgebung höchstens; die ältesten fallen weg. */
const MAX_PENDING_LINKS = 100

const byEnvironment = new Map<string, Map<string, PendingLink>>()

export function pendingLinks(environmentPath: string): PendingLink[] {
  return [...(byEnvironment.get(environmentPath)?.values() ?? [])]
}

export function rememberLink(environmentPath: string, link: PendingLink): PendingLink[] {
  const links = byEnvironment.get(environmentPath) ?? new Map<string, PendingLink>()
  links.delete(link.sessionId)
  links.set(link.sessionId, {
    sessionId: link.sessionId,
    path: link.path,
    ...(link.stage ? { stage: link.stage } : {}),
    ...(link.feature ? { feature: true as const } : {})
  })
  while (links.size > MAX_PENDING_LINKS) links.delete(links.keys().next().value!)
  byEnvironment.set(environmentPath, links)
  return pendingLinks(environmentPath)
}

export function forgetLink(environmentPath: string, sessionId: SessionId): PendingLink[] {
  const links = byEnvironment.get(environmentPath)
  links?.delete(sessionId)
  if (links && !links.size) byEnvironment.delete(environmentPath)
  return pendingLinks(environmentPath)
}
