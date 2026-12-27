/**
 * Die Gründe, aus denen das Studio-Werkzeug abweist (design-studio/24, Spike 06 §3.8),
 * mit denen der Auftragsdatei bei `report_result`: fehlt, gerade in Arbeit, nicht schreibbar,
 * mit denen der Prüftab-Freigabe (design-studio/20): keine, abgelaufen, widerrufen,
 * außerhalb ihres Umfangs, kein Prüftab offen, und mit denen des Dev-Browsers
 * (agent-driven-interactions/61): kein Prototyp, mehrere ohne Wahl, kein Fenster
 * der Umgebung, ein offener Entwurf im Studio, die Ansicht ging nicht auf. Eine geschlossene Menge; die
 * Oberfläche zeigt jeden als Wort.
 */
export const STUDIO_REFUSALS = [
  'unknown-token',
  'no-token',
  'replay',
  'already-bound',
  'not-bound',
  'expired',
  'revoked',
  'superseded',
  'wrong-environment',
  'foreign-session',
  'outside-environment',
  'invalid',
  'gone',
  'busy',
  'failed',
  'unknown-tool',
  'gateway-unreachable',
  'gateway-gone',
  'no-approval',
  'approval-expired',
  'approval-revoked',
  'outside-scope',
  'no-check-tab',
  'no-prototype',
  'ambiguous-prototype',
  'no-window',
  'draft-open',
  'view-failed',
  // agent-driven-interactions/63: `dev_feedback` ohne eigene offene Ansicht.
  'no-view'
] as const
export type StudioRefusal = (typeof STUDIO_REFUSALS)[number]
