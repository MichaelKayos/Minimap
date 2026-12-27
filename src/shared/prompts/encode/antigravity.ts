/**
 * Kodierer `antigravity` für den Startprompt von `agy -i` (cli-aufrufe/20, ADR 0046), bisher ohne Schutz. Derselbe
 * Schutzsatz wie jedes Argument (`terminal.ts`): Steuerzeichen entfernt, Windows-Zeilenenden `\n`, Einzelwortschutz,
 * Überlänge abgelehnt. Ein `--` passt nicht zwischen `-i` und seinen Wert; ein Text mit `-` am Anfang bekommt darum ein
 * Leerzeichen davor und ist so in keinem Parser ein Schalter.
 */
import { ARGUMENT_RULES, argumentValue, type ArgumentValue } from './terminal'

export const antigravityInteractive = (text: string): ArgumentValue =>
  argumentValue(text, ARGUMENT_RULES, (value) => (value.startsWith('-') ? ' ' + value : value))
