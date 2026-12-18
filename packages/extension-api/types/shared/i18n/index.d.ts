// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die Texte der Oberfläche in Deutsch und Englisch (docs/adr/0005). Hauptprozess
 * und Oberfläche lesen denselben Katalog.
 *
 * - `de/` ist die Quelle, `en/` hat dieselbe Form. Ein fehlender Eintrag lässt
 *   `npm run typecheck` scheitern.
 * - Ein Eintrag ist Text oder eine Funktion mit Parametern. Anführungszeichen
 *   und Einzahl/Mehrzahl stehen im Katalog, nicht am Aufruf.
 * - Nur Text der Oberfläche. Logs bleiben deutsch, und was an `claude` geht
 *   oder auf dessen Bildschirm gesucht wird, kommt nie von hier
 *   (.scratch/app-rahmen/specs/i18n.md, Abschnitt 3).
 */
import { type Messages } from './de';
export type { Messages };
export declare const LANGUAGES: readonly ["de", "en"];
export type Language = (typeof LANGUAGES)[number];
/** Was im Menü gewählt ist. `system` folgt der Sprache des Systems. */
export type LanguageSetting = Language | 'system';
/** Der Name einer Sprache in ihr selbst, für das Menü. */
export declare const languageNames: Record<Language, string>;
/** Für `Intl`: Zeit, Zahlen. */
export declare const localeOf: Record<Language, string>;
export declare function messagesFor(language: Language): Messages;
/** Unbekanntes heißt `system`. */
export declare function toLanguageSetting(value: unknown): LanguageSetting;
/** Deutsch, wenn die erste Sprache des Systems Deutsch ist, sonst Englisch. */
export declare function systemLanguage(preferred: readonly string[]): Language;
/**
 * Die Sprache der App. `override` (aus `MINIMAP_LANGUAGE`, für Tests und
 * Screenshots) gewinnt vor der Wahl im Menü, die Wahl vor dem System.
 */
export declare function resolveLanguage(setting: LanguageSetting, preferred: readonly string[], override?: string): Language;
/** Kommandozeilen-Schalter, mit dem ein Fenster seine Sprache schon beim Laden kennt. */
export declare const LANGUAGE_ARGUMENT = "--minimap-language=";
/** Aus `process.argv` des Preload-Skripts. Ohne Schalter Deutsch. */
export declare function languageFromArguments(argv: readonly string[]): Language;
