import { childEntry, ROOT_ENTRY } from '../brands'

/**
 * Der Ordner des Studios im Projekt (`.minimap/studio`): Prototypen, Rückmeldungen und Designsysteme des Studios,
 * dazu die Ideen und Personas der Assistenten (erweiterungen/30). Beide lesen ihn, darum steht er in shared.
 */
export const STUDIO_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'studio')
