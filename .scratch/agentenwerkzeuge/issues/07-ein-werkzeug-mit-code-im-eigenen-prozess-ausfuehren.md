# 07: Ein Werkzeug mit Code im eigenen Prozess ausführen

**What to build:** Die Laufzeit führt ein aktiviertes Werkzeug je Aufruf in einem eigenen `utilityProcess` aus, mit Zeitgrenze und Grenze der Ausgabe.

**Type:** task

**Blocked by:** 06, agent-harness/10

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 56, 57, 58, 60, 103, 156

**Anforderungen:** A21, A26, A27

ADR `0056-werkzeuge-von-agenten-mit-code-aus-dem-projekt`. Belegt ist am 24. Dezember 2026 nur, dass Electron 45.7.0 im Node-Modus `.ts` mit Typannotationen ausführt.

## Abnahmekriterien

- [ ] Ein Werkzeug ist `tools/<name>/tool.mjs` oder `tool.ts` mit einem Export aus `name`, `description`, `input` (JSON Schema) und `run(input, ctx)`; ein Modul ohne diese Form startet nicht und nennt den Grund.
  - Prüfung: standard · Test mit gültigem und ungültigem Modul unter `fixtures/` · manual
- [ ] `ctx` gibt genau `call(operation, input)` durch das Tor mit der Stufe des Aufrufers, den Arbeitsordner und ein Abbruchsignal. Eine Operation über der Stufe wird abgewiesen.
  - Prüfung: critical · Test: Operation über der Stufe; Test der Form von `ctx` · manual
- [ ] Jeder Aufruf läuft in einem eigenen `utilityProcess` mit dem Arbeitsordner des Agenten als Verzeichnis; die Fuse `runAsNode: false` bleibt, und kein `node` im PATH wird vorausgesetzt.
  - Prüfung: critical · Test im gepackten Build unter Windows, macOS und Linux · manual
- [ ] `tool.ts` läuft nur, wenn der `utilityProcess` die Typen selbst entfernt; der Test belegt es im gepackten Build. Trägt er es nicht, nimmt die Laufzeit nur `tool.mjs`, und das Ticket nennt den Befund.
  - Prüfung: review · Test im gepackten Build; Befund im Kommentar des Tickets · manual
- [ ] Nach 60 Sekunden oder 1 MB Ausgabe (Vorgaben, als Einstellungen) beendet die Laufzeit den Prozess und antwortet mit einem geschlossenen Grund; es bleibt kein Prozess zurück.
  - Prüfung: critical · Test mit einer Endlosschleife und mit zu großer Ausgabe, je System · manual
- [ ] Ein nicht aktiviertes Werkzeug führt die Laufzeit nie aus.
  - Prüfung: critical · Test: Hash stimmt nicht, kein Prozess startet · manual
- [ ] Ein Werkzeug nutzt nur der Agent, der es geschrieben hat; es lädt keine Pakete von außen (E58, E60).
  - Prüfung: standard · Test mit einem zweiten Agenten und mit einem `import` eines Pakets · manual

## Comments
