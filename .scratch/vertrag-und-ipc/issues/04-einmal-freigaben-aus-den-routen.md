# 04: Einmal-Freigaben mit Ablauf aus den Routen an einer Stelle

**What to build:** Die drei von Hand gebauten Freigaben mit Ablauf in den Routen nutzen ein gemeinsames Modul, das die Uhr als Parameter nimmt und außerhalb von `src/main/ipc/routes/` liegt.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ipc/routes/extension-flow.ts:30-53`: Token aus `randomUUID`, Ablauf `Date.now() + 120000`, einmal einlösbar über `take`.
- `src/main/ipc/routes/ideation.ts:37-83`: `createGrants` mit Ablauf `Date.now() + 60000`, höchstens 8 offene, jede Teilaufgabe einmal.
- `src/main/ipc/routes/terminal-focus.ts:22-99`: `Permit` mit Ablauf `Date.now() + 3_000`, einmal einlösbar über `focus`.
- Dasselbe Muster dreimal, jedes mit eigener Uhr: Ein Test des Ablaufs braucht die falsche Uhr von Vitest, und eine Korrektur (etwa an der Prüfung „einmal“) muss dreimal geschehen. ADR 0015 zählt die Uhr zu den echten Grenzen; die Routen sollen nur weiterreichen.

## Abnahmekriterien

- [ ] Ein Modul für einmal einlösbare Freigaben mit Ablauf nimmt die Uhr als Parameter; sein Ort steht im Kopfkommentar begründet (Vorschlag: neben `WindowPart` unter `src/main/page/`, weil die Freigaben an der Seite hängen).
  - Prüfung: standard · Unit-Test prüft Ablauf, einmaliges Einlösen und Verwerfen ohne falsche Uhr von Vitest · manual
- [ ] `extension-flow.ts`, `ideation.ts` und `terminal-focus.ts` nutzen das Modul; keine der drei liest `Date.now()` selbst.
  - Prüfung: standard · Die bestehenden Tests der drei Routen bleiben grün · manual
- [ ] Verhalten unverändert: Fristen 120 s, 60 s und 3 s, Grenze von 8 Freigaben bei der Ideation.
  - Prüfung: standard · Tests nennen die Fristen · manual

## Comments
