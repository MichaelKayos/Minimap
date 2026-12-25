# 32: `minimap serve` startet den Kern ohne Fenster

**What to build:** `minimap serve` startet das Programm der App ohne Fenster im Vordergrund; der Kern öffnet die lokale Tür, und jeder Befehl der CLI bekommt von ihm eine Antwort in der Hülle der Agenten-API statt `app-not-running`.

**Type:** task

**Blocked by:** 24

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidungen 11, 14, 17

**Anforderungen:** A1, A4

Baut auf PR #351 auf (E12), als Folgearbeit nach dessen Merge. Vorarbeit: Spike [Kern unter reinem Node](../../architecture/research/spikes/kern-unter-node/README.md), Lauf `tuer`. Geteilte Dateien mit 33 und 34: `src/main/app/compose.ts`, `src/main/app/minimap-cli.ts`, `src/main/app/agent-door-parts.ts`; die drei Tickets laufen nacheinander.

## Abnahmekriterien

- [ ] `minimap serve` in einem Profil ohne laufende App: Der Befehl bleibt im Vordergrund, öffnet kein Fenster und meldet auf stdout als Wort, dass der Kern bereit ist, sobald die Tür offen ist. `minimap --help` nennt `serve`.
  - Prüfung: standard · E2E: Start gegen ein eigenes Profil, kein Fenster gezählt, die Zeile erscheint · manual
- [ ] Solange `minimap serve` läuft, antwortet ein Befehl aus dem Katalog (etwa `minimap view windows --json`) aus einem zweiten Terminal mit der Hülle `{ apiVersion, ok, … }` des Kerns; ohne Token lautet der Grund `no-caller`, nicht `app-not-running`.
  - Prüfung: standard · E2E: Aufruf der CLI gegen den laufenden Kern, Hülle und Exitcode geprüft · manual
- [ ] Strg+C beendet den Kern geordnet: Die Datei der Tür ist danach weg, der Exitcode ist 0, und der nächste Befehl antwortet wieder `app-not-running`.
  - Prüfung: standard · E2E: Signal an den Prozess, Datei der Tür und Exitcode geprüft; unter Windows derselbe Weg · manual
- [ ] Ohne laufenden Kern antwortet jeder Befehl außer `serve` weiter sofort `app-not-running` (Exitcode 5) und startet nichts; die Textfassung nennt `minimap serve`, deutsch und englisch aus dem Katalog `src/shared/i18n/`.
  - Prüfung: standard · Unit-Test des CLI-Gesichts in beiden Sprachen; kein Prozess wird gestartet · manual
- [ ] `minimap serve` findet das Programm der App im Paket unter Windows, macOS und Linux, weil die App die CLI mitbringt. Findet es das Programm nicht, antwortet es mit einem geschlossenen Grund und einem Exitcode, ohne zu werfen.
  - Prüfung: review · Test des Pfads je System; Start aus dem gebauten Paket des eigenen Systems · manual
- [ ] `minimap autopilot <Ordner>` bleibt, wie er ist: eigener Prozess, Sperre je Ordner, keine Tür. Läuft ein Autopilot neben `minimap serve` im selben Profil, überschreibt er die Datei der Tür nicht.
  - Prüfung: standard · Bestehende Tests des Autopiloten laufen durch; Test: Datei der Tür unverändert nach Start eines Autopiloten · manual

## Comments
