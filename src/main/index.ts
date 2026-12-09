// Einstieg des Hauptprozesses. Alles Weitere steht in `app/compose.ts`.
import { compose } from './app/compose'
import { hostParts, hostShell } from './app/host-parts'

compose(hostParts(), hostShell)
