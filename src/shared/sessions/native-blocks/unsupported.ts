import { identifier } from '../native-values'
import { defineBlock } from './envelope'

/** Rückfall für unbekannte oder ungültige Inhalte: nur die Textalternative und der ursprüngliche Typ. */
export const unsupportedBlock = defineBlock('unsupported', { original: identifier })
