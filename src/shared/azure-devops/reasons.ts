/** Warum ein Zugriff auf Azure DevOps nicht ging (azure-devops/02, ADR 0057): die geschlossene Menge des Ports `AzureDevOps`. */
export const azureReasons = [
  'program-missing',
  'extension-missing',
  'signed-out',
  'not-found-or-denied',
  'timeout',
  'cancelled',
  'too-many',
  'unavailable'
] as const
export type AzureReason = (typeof azureReasons)[number]

/**
 * Warum Verbinden oder Trennen nicht ging: die Gründe des Dienstes und die eigenen. `changed`: Die Datei im Ordner nennt
 * inzwischen eine andere Verbindung. `not-saved`: Datei oder Bestätigung ließ sich nicht ändern. `busy`: Eine Prüfung läuft.
 */
export const connectionReasons = [...azureReasons, 'invalid', 'changed', 'not-saved', 'busy'] as const
export type ConnectionReason = (typeof connectionReasons)[number]
