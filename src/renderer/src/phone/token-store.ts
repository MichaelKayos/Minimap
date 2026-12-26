/**
 * Der Zugang dieses Handys im Speicher seines Browsers. Der einzige Ort dafür: Die Handyseite hat keine App-Daten, und
 * ohne den Zugang müsste man bei jedem Besuch neu koppeln. Daneben steht, ob dieses Gerät meldet, wenn etwas wartet. Der Schlüssel bleibt, damit gekoppelte Geräte es bleiben.
 */
const key = (scope: string): string => 'minimap-' + scope

export function storedToken(scope: string): string {
  try {
    return localStorage.getItem(key(scope)) ?? ''
  } catch {
    return ''
  }
}

/** Ob der Browser den Zugang behält; im privaten Modus kann er ablehnen. */
export function storeToken(scope: string, token: string): boolean {
  try {
    localStorage.setItem(key(scope), token)
    return true
  } catch {
    return false
  }
}

const NOTIFIES = 'minimap-notifies'

export function storedNotifies(): boolean {
  try {
    return localStorage.getItem(NOTIFIES) === 'true'
  } catch {
    return false
  }
}

export function storeNotifies(on: boolean): void {
  try {
    localStorage.setItem(NOTIFIES, String(on))
  } catch {
    // Behält der Browser nichts, ist es nach dem Neuladen wieder aus.
  }
}
