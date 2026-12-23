/**
 * Die Gründe, aus denen der Host eine Erweiterung abschaltet (Architektur §4, Q23): eine geschlossene Menge, als
 * Wort in der Liste der Erweiterungen (erweiterungen/06, 07). Der Lader (10) setzt `invalid-manifest` (Manifest
 * fehlt, ist kein JSON oder passt nicht zum Schema, oder seine `id` ist nicht der Name des Ordners), `reserved-id`
 * (die `id` gehört einer Kern-Erweiterung, Q16) und `incompatible-version` (`minAppVersion` ist neuer als die App);
 * `load-failed` und `crashed` kommen beim ersten Gebrauch und vom Erweiterungs-Host-Prozess (12), `too-slow` vom Host,
 * wenn er wiederholt wegen `slow-consumer` getrennt wurde (Ereignisse nicht quittiert, ADR 0027). `name-conflict`
 * setzt das Register im Fenster (`registerPlugins`, erweiterungen/25): Eine Nutzer-Erweiterung trägt einen Namen
 * (Befehl, Seite, Einstellung, Bereich) oder eine `id`, die schon im Register steht; nur sie steht, die übrigen
 * laufen. Im Hauptprozess setzt ihn erst erweiterungen/19.
 */
export const FAILURE_REASONS = [
  'crashed',
  'load-failed',
  'incompatible-version',
  'invalid-manifest',
  'reserved-id',
  'too-slow',
  'name-conflict'
] as const

export type FailureReason = (typeof FAILURE_REASONS)[number]
