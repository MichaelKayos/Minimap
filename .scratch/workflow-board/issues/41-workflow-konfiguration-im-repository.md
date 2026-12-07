# 41: Workflow-Konfiguration im Repository

**Früher:** `ai-workflow/41`

**What to build:** Liegt `.scratch/workflow.json` im Repository, gilt sie für alle im Team; sonst gilt die lokale Konfiguration wie bisher.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Gibt es im Ordner die Datei `.scratch/workflow.json` (fester Ort, auch wenn sie einen anderen Basisordner nennt), liest das Board Basisordner, Spalten, Zuordnung und Vorlagen daraus; Änderungen von außen werden übernommen.
- [x] „Workflow konfigurieren“ zeigt, wo die Konfiguration liegt, und bietet „Im Repository speichern“ an; liegt sie dort, speichert der Dialog in die Datei, ohne fremde Änderungen zu überschreiben.
- [x] Ohne Datei gilt die lokale Konfiguration unverändert.
- [x] `docs/agents/issue-tracker.md` beschreibt die Datei.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: Datei im Repository, lokale Konfiguration als Rückfall (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): `src/main/workflow/repo-config.ts` liest `.scratch/workflow.json` (Fassung `version: 1`, Prüfung wie lokal über `normalizeConfig`, auch alte Farben), der Wächter je Fenster beobachtet die Datei auch vor ihrem Entstehen und schickt `workflow.configChanged` mit `WorkflowConfigState` (`source: repo|local`, `hash`, `problem`). Speichern schreibt bei `repo` die Datei (stabile Schlüsselfolge, zwei Leerzeichen, Zeilenende) nur auf den gelesenen Stand, sonst `changed`; „Im Repository speichern“ (`workflow.storeConfigInRepo`) legt sie aus der lokalen an und überschreibt nie. Eine kaputte Datei oder neuere Fassung wird übergangen, es gilt die lokale (`problem`). Offen: Anzeige von Quelle, Knopf und Meldungen im Dialog (Kriterium 2). Tests in `workflow.test.ts`.
- Umgesetzt (7. Dezember 2026): `ConfigSourceLine.vue` oben im Dialog zeigt den Ort (Repository mit `.scratch/workflow.json` in Mono, sonst „Nur auf diesem Rechner“) mit einem Satz dazu. Lokal ohne Problem: Knopf „Im Repository speichern“ (kein Primärknopf, das bleibt „Speichern“), Ergebnis in der Zeile darunter; bei geändertem Entwurf der Hinweis, dass nur der gespeicherte Stand angelegt wird. Taugt die Datei nicht (`invalid`/`version`), roter Hinweis, dass die lokale gilt; der Knopf entfällt dann. Ändert sich die Konfiguration bei offenem Dialog oder meldet Speichern `changed`, lädt ein unveränderter Entwurf still neu; ein geänderter bleibt, ein Hinweis bietet „Neu laden“ (verwirft) und „Weiter bearbeiten“ (Speichern ersetzt dann den neuen Stand). „Geändert“ zählt jetzt gegen den Stand, von dem der Entwurf ausging. Geprüft mit Typecheck, ESLint und Unit-Tests; nicht im Fenster geprüft, E2E nicht gelaufen.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft.
