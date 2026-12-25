/**
 * Woran Minimap die Eingabe eines Anbieters im Terminal erkennt, als Daten je Anbieter (sessions/94, E205). Gelesen
 * werden sie in `prompt-screen.ts`. Ohne Eintrag tippt Minimap in Sessions des Anbieters keinen Auftrag. Jedes Muster
 * belegt eine Aufnahme; neuer Anbieter: `docs/howto/eingabe-eines-anbieters.md`.
 */
import type { StartingSession } from '../cli-calls/providers'
import type { SessionLocation } from '../session'

/** Die Muster gelten für Zeilen ohne Leerraum am Ende; schwach Gedrucktes ist in den Linien durch Leerzeichen ersetzt. */
export interface PromptPattern {
  /** Womit die erste Zeile der Eingabe beginnt. */
  marker: string
  /** Die Spalte der Schreibmarke in einer leeren Eingabe, ab 0. */
  emptyColumn: number
  /** Die Zeile direkt über der Eingabe, gleich zu welcher Session sie gehört. */
  above: RegExp
  /**
   * Nur wo der Anbieter dort den Namen der Session zeigt: `named` fängt ihn als erste Gruppe, `unnamed` ist die Zeile
   * einer Session ohne Namen. Ohne Angabe lässt sich die Session am Bildschirm nicht prüfen.
   */
  session?: { named: RegExp; unnamed: RegExp }
  /** Die erste Zeile unter der Eingabe. */
  below: RegExp
  /** Anfänge, mit denen der Anbieter die Eingabe als Befehl liest; ein automatischer Auftrag darf sie nicht haben. */
  commandStarts: readonly string[]
  /** Welche davon ein Auftrag eines Workflows trotzdem haben darf. */
  workflowStarts?: readonly string[]
  /** Der Ort, unter dem die Liste des Anbieters eine Session nennt, die im Terminal der App hängt. */
  listedAs: SessionLocation
}

/** Nach der Kennung des Anbieters; seine weiteren Konten nehmen denselben Eintrag. */
export type PromptPatterns = Readonly<Record<string, PromptPattern>>

/**
 * Das Aussehen von `claude attach` ist nicht dokumentiert (2.1.326). Die Linien über und unter der Eingabe sind nicht
 * schwach gedruckt; rechts in der oberen steht der Name der Session, wenn sie einen hat.
 */
export const claudePrompt: PromptPattern = {
  marker: '❯',
  emptyColumn: 2,
  above: /─$/,
  session: { named: /^─* (.+) ─+$/, unnamed: /^─{10,}$/ },
  below: /^─{10,}$/,
  commandStarts: ['!', '/', '#'],
  // Ein Auftrag beginnt oft mit einer Markdown-Überschrift.
  workflowStarts: ['#'],
  listedAs: 'background'
}

/** Codex und Gemini fehlen, bis es Aufnahmen ihrer Eingabe gibt. */
export const promptPatterns = { claude: claudePrompt } satisfies Partial<Record<StartingSession, PromptPattern>>
