/**
 * Fragt Git im sichtbaren Terminal gerade etwas (I6)? Minimap fängt keine
 * Abfrage ab und antwortet nie selbst; sie entscheidet nur, wann das Terminal
 * unter der Aktion aufklappt. Reine Funktionen; Fälle in `fixtures/git/git-prompt.json`.
 *
 * Die Regel, in dieser Reihenfolge:
 * 1. Maßgeblich ist nur die letzte, noch nicht beendete Zeile der Ausgabe (nach
 *    dem letzten `\n` oder `\r`), ohne Steuerfolgen. Ist sie leer, wartet Git
 *    nicht: Seine Fortschrittszeilen enden auf `\r`, jede Meldung auf `\n`.
 * 2. `prompt`: Die Zeile sieht aus wie eine bekannte Abfrage (Benutzername,
 *    Passwort, Passphrase, PIN, Token, Host-Schlüssel mit „yes/no“), in jeder
 *    Sprache, die mit diesen Wörtern oder einem `?`/`:` am Ende fragt. Dann
 *    klappt das Terminal sofort auf.
 * 3. `partial`: Sonst eine angefangene Zeile ohne Zeilenende. Bleibt sie so,
 *    ohne weitere Ausgabe, `PROMPT_QUIET_MS` lang, während Git noch läuft,
 *    gilt auch sie als Abfrage (unbekannte Helfer, übersetzte Texte). Ein
 *    falscher Treffer kostet nur ein Terminal, das aufklappt.
 * 4. `none`: nichts.
 */
import { stripVTControlCharacters } from '../terminal/vt-control'

/** So lange darf eine angefangene Zeile ohne weitere Ausgabe stehen, bevor sie als Abfrage gilt. */
export const PROMPT_QUIET_MS = 1_500

type PromptState = 'prompt' | 'partial' | 'none'

/** So viel vom Ende der Ausgabe genügt für die letzte Zeile. */
const TAIL_CHARS = 512

/** Wörter, nach denen Git, ssh und Credential-Helfer fragen; am Ende steht `:` oder `?`. */
const KNOWN_PROMPT =
  /(user ?name|password|passphrase|passcode|\bpin\b|token|otp|verification code|benutzername|passwort|kennwort)[^\n]*[:?]\s*$/i

/** Host-Schlüssel von ssh: „Are you sure you want to continue connecting (yes/no/[fingerprint])?“ */
const YES_NO = /\(yes\/no[^)]*\)\??\s*$/i

/** Das Ende der Ausgabe, das `promptState` braucht; der Rest darf weg. */
export function promptTail(output: string): string {
  return output.length > TAIL_CHARS ? output.slice(-TAIL_CHARS) : output
}

/** Was die Ausgabe bis hier über eine Abfrage sagt (Regel oben). */
export function promptState(output: string): PromptState {
  const text = stripVTControlCharacters(promptTail(output))
  const line = text.slice(Math.max(text.lastIndexOf('\n'), text.lastIndexOf('\r')) + 1)
  if (line.trim() === '') return 'none'
  return KNOWN_PROMPT.test(line) || YES_NO.test(line) ? 'prompt' : 'partial'
}
