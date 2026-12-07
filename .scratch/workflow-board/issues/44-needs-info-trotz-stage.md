# 44: needs-info und needs-triage vor der Spalte

**Früher:** `ai-workflow/44`

**What to build:** Setzt eine Session `needs-info` oder `needs-triage`, steht die Karte wieder in der Spalte dieses Status, auch wenn `stage` eine andere nennt.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `needs-triage` und `needs-info` gehen vor `stage`: die Karte steht in der Spalte, die die Zuordnung für den Status nennt; der Start heißt „Triagieren“ bzw. „Klären“.
- [x] Andere Status folgen weiter `stage`, wie bisher.
- [x] `docs/agents/issue-tracker.md` beschreibt den Vorrang.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: Status geht vor (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): `columnOf` stellt `needs-triage`/`needs-info` in die Spalte ihres Status (`statusColumn`), `columnFromStage` gilt für sie nicht mehr; die Phase bleibt „Triagieren“/„Klären“. Entscheidung: Weil `stage` für sie nicht zählt, lehnt das Board das Verschieben eines solchen Tickets in eine andere Spalte mit „Erst triagieren“ ab (`moveRefusal`), und neue Tickets bekommen kein `stage` mehr (sie stehen in der Spalte von `needs-triage`, nicht in der Auffangspalte). Unit-Tests in `board.test.ts`, `BoardRules.test.ts`, `workflow.test.ts`; E2E nicht gelaufen. Der Hinweis in „Neues Ticket“ nennt noch die Auffangspalte; die Oberfläche nimmt dafür `workflow.inboxColumn`.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft.
