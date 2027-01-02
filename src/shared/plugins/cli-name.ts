import * as v from 'valibot'
import { CLI_NAME } from './define'

/** Die ID einer Erweiterung oder der Name eines ihrer Befehle: für die CLI ohne Anführungszeichen. */
export const cliName = v.pipe(v.string(), v.maxLength(64), v.regex(CLI_NAME))
