# 08: Fehler mit Art (Arbeitspaket 1.5)

**Früher:** `technik/17`, davor `architektur/13`

**What to build:** Ergebnisse tragen neben der Meldung ein `kind` (`workspace-trust`, `elsewhere`, `not-running`, `cli-failed`, `invalid-input` …). Die Texte bleiben vorerst, wo sie sind. Das Sonderfeld `workspaceTrustCommand` wird ein Fall davon. Befund B2 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 1, Arbeitspaket 1.5.

**Blocked by:** [06](06-bereiche-umziehen.md)

**Status:** resolved

- [x] Ergebnisse mit Fehler tragen ein `kind`; `workspaceTrustCommand` ist ein Fall davon
- [x] Die Oberfläche entscheidet nirgends mehr anhand eines Meldungstexts

## Comments
- **Umgesetzt (4. Dezember 2026):** `shared/failure.ts` mit `Failure`: `kind` und `message`, bei `workspace-trust` und `bypass-disclaimer` zusätzlich `command`. Weitere Arten: `cli-failed`, `invalid-input`, `busy`, `elsewhere`, `not-running`, `gone`, `not-ready`, `unexpected`. `main/failed.ts`: `Failed` trägt die Art, `failureOf` macht aus jedem Fehler ein `Failure` (ohne Art: `unexpected`). Starten, Fortsetzen und Umbenennen liefern `failure: Failure` statt Text; `workspaceTrustCommand` und `bypassDisclaimerCommand` sind entfallen. Die Texte sind unverändert. `NewSessionView` entscheidet nach `kind`; Store und Umbenennen-Dialog zeigen `message`.
- **Abweichung:** `invalid-input` aus dem Router bleibt eine abgelehnte Anfrage, kein Ergebnis: Sie kommt nur bei einem Programmfehler vor, nicht durch Bedienung. Die Oberfläche macht aus jeder abgelehnten Anfrage `unexpected` mit dem bisherigen Text. Einen Test für die Arten beim Fortsetzen gibt es nicht; es gibt bisher keinen Unit-Test für `resume.ts`.
- **Geprüft:** `failed.test.ts`; `new-session.test.ts` (`workspace-trust`, `bypass-disclaimer`, `cli-failed`) und `rename.test.ts` (alle Arten des Umbenennens) erwarten jetzt die Art und waren vor der Änderung rot. In `src/renderer` vergleicht keine Stelle einen Meldungstext. `npm run typecheck`, `npm run lint` grün; `npm test` 479 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, darunter der Hinweis zum Bestätigen des Ordners mit „Befehl kopieren“; 1 rot („speichert eine Diagnoseaufzeichnung …“, rot schon vor diesem Branch). Gepackte App und macOS nicht geprüft.
