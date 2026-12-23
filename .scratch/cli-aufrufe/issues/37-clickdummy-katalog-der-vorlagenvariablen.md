# 37: Clickdummy: Katalog der Vorlagenvariablen in den Einstellungen

**What to build:** Ein Clickdummy unter `prototype/vorlagenvariablen/` aus den echten Komponenten, im Reiter „Variablen“ von Einstellungen › Workflow › Vorlagen (Q13): lesender Katalog aller Variablen mit Namen, Beschreibung, wo verfügbar und Beispielwert der aktuellen Umgebung; im Entwurf einer Vorlage bekannte und unbekannte Variablen.

**Type:** prototype

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Clickdummy mit `npm run clickdummy -- cli-aufrufe/vorlagenvariablen` im Reiter „Variablen“ von Einstellungen › Workflow › Vorlagen, mit allen heutigen Variablen und denen aus Q12.
  - Prüfung: standard · erreichbar · studio
- [ ] Zustände: Beispielwert vorhanden, leer (Kontext fehlt, etwa kein Ticket), kein Repository; im Entwurf „unbekannt“ als Wort.
  - Prüfung: standard · alle Zustände erreichbar · studio
- [ ] Kein erklärender Hinweistext außer der Beschreibung je Variable; Status immer als Wort.
  - Prüfung: review · Impeccable-Kritik ohne Befund dazu · studio
- [ ] Der Nutzer hat den Clickdummy abgenommen; Abweichungen stehen in der Spec.
  - Prüfung: critical · Abnahme des Nutzers im Ticket vermerkt · manual

## Comments
- 2026-12-22 (Clickdummy, Runde 1): Clickdummy unter [`prototype/variablen/`](../prototype/variablen/README.md) statt `prototype/vorlagenvariablen/` (`npm run clickdummy -- cli-aufrufe/variablen`): Reiter „Vorlagen“, „Prompt-Texte“, „Variablen“; Katalog aus dem echten Verzeichnis mit Beispielwerten aus den Resolvern, „leer“ ohne Kontext; Anker `variable-<id>` für die Verweise aus „Aufruf“ (Q23); im Entwurf einer Vorlage „unbekannt“ und „Baustein“ als Wort. Zustände `#katalog`, `#ohne-ticket`, `#kein-repository`, `#worktree`, `#verweis`, `#aufruf`, `#keine-treffer`, `#entwurf`, Bilder bei 1280 und 1030 px unter `bilder/`. Dreizehn offene Fragen mit Empfehlung im README; Abnahme des Nutzers steht aus.
- 2026-12-22 (Abnahme Clickdummy, Orchestrator): Clickdummy abgenommen wie gebaut (Q33); Q35 („gilt hier nicht“ statt „unbekannt“ für bekannte, hier ungültige Variablen) und Q40 (übrige Fragen nach Empfehlung).
