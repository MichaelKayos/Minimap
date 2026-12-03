/**
 * Der API-Zugang der Oberfläche: Nur hier steht `window.minimap`. Noch ohne
 * `provide`/`inject` (Arbeitspaket 5.1); bis dahin greifen ältere Stellen
 * weiter direkt zu, neue nehmen dieses Modul.
 */
import type { MinimapApi } from '../../../shared/contract'

export const api: MinimapApi = window.minimap
