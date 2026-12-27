import type { SettingValue } from './settings'

/** Nur öffentliche DNS-Namen per HTTPS auf dem Standardport, ohne Zugangsdaten. */
export function imageAddress(value: string, base?: URL) {
  try {
    const url = new URL(value, base)
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.href.length > 4096)
      return undefined
    const host = url.hostname
    if (!/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z][a-z0-9-]*$/i.test(host)) return undefined
    if (/\.(localhost|local|localdomain|internal|lan|home|home\.arpa)$/i.test(host)) return undefined
    url.hash = ''
    return url
  } catch {
    return undefined
  }
}

/** Die Freigaben externer Bilder: je Ordner Host → erlaubt oder blockiert (`markdownImageAccess`). */
type ImageAccess = SettingValue<'markdownImageAccess'>
export type ImageDecision = 'allow' | 'block'

/**
 * Setzt oder löscht (`undefined`) die Entscheidung für einen Host in einem Ordner. Ohne
 * Host fällt der Ordner ganz weg. Eine Stelle für die Freigabe am Bild (`ExternalImage.vue`)
 * und „Entfernen“ auf der Seite Einstellungen (app-rahmen/75, Entscheidung 23).
 */
export function withImageDecision(
  all: ImageAccess,
  folder: string,
  host: string,
  decision: ImageDecision | undefined
): ImageAccess {
  const domains = { ...all[folder] }
  if (decision) domains[host] = decision
  else delete domains[host]
  const next = { ...all }
  if (Object.keys(domains).length) next[folder] = domains
  else delete next[folder]
  return next
}

/** Die Freigaben eines Ordners, natürlich nach Host sortiert: bilder-2 vor bilder-10 (app-rahmen/85, F18). */
export function imageGrants(all: ImageAccess, folder: string): { host: string; decision: ImageDecision }[] {
  return Object.entries(all[folder] ?? {})
    .map(([host, decision]) => ({ host, decision }))
    .sort((a, b) => a.host.localeCompare(b.host, undefined, { numeric: true }))
}
