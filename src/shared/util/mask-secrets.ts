import { masked } from './credentials'

/** `API_KEY`, `apiKey`, `DEPLOY_KEY`; ein `sortKey =` oder `key =` im Quelltext bleibt lesbar. */
const upperName = /[A-Z0-9]_$/
const secretName = /(?:api|private|access|secret|auth|signing|encryption)[-_]?$/i

/** Häufige Schlüsselformate vor der Anzeige ausblenden. Kein vollständiger Schutz für fremde Ausgaben. */
export function maskText(value: string) {
  return masked(value, {
    sign: '•••',
    secretKey: (before) => upperName.test(before) || secretName.test(before),
    secretField: () => true
  })
}
