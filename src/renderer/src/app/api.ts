/**
 * Der API-Zugang der Oberfläche: Nur hier steht `window.minimap`, alle
 * anderen Stellen nehmen dieses Modul. Noch ohne `provide`/`inject`
 * (Arbeitspaket 5.1).
 */
import type { MinimapApi } from '../../../shared/contract'

export const api: MinimapApi = window.minimap
