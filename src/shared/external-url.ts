/**
 * Was die App an den Browser gibt (A2): nur Adressen mit `http:` oder
 * `https:`, ohne Zugangsdaten. Gibt die geprüfte Adresse zurück, sonst nichts.
 */
export function externalUrl(address: string): string | undefined {
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return undefined
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
  if (url.username || url.password) return undefined
  return url.href
}
