/**
 * Der Befehl des Servers `minimap` als Schema und Typ aus einer Quelle (agenten-zugriff/11): Der Zusammenbau erzeugt
 * ihn, der Eingang eines Turns (`turnInputSchema`) prüft ihn. Eigenes Modul ohne die Tokens, damit `agent-provider.ts`
 * es ohne Importzyklus laden kann.
 */
import * as v from 'valibot'

/**
 * Wie der Client den Prozess startet: das Programm der App mit dem Startschalter (`mcpServerArguments`).
 *
 * Bewusst ohne `env`: Der Befehl landet als Argument in der Befehlszeile (`--mcp-config`, `-c`), dort hätte ein Wert
 * aus der Umgebung nichts zu suchen. Variablen der Session gehen getrennt in die Umgebung des Turns. `never` lässt die
 * Typprüfung jeden Befehl mit `env` ablehnen, auch einen aus einer Variable; sonst fiele er erst zur Laufzeit auf.
 */
export const sessionServerCommandSchema = v.strictObject({
  command: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  args: v.pipe(v.array(v.string()), v.readonly()),
  env: v.exactOptional(v.never())
})
export type SessionServerCommand = Readonly<v.InferOutput<typeof sessionServerCommandSchema>>
