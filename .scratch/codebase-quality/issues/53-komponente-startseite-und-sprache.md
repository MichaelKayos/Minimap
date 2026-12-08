# 53: Startseite und Sprache als Komponenten prüfen

**What to build:** Die Startseite und das Umschalten der Sprache in der Oberfläche haben Komponententests; die Stufe `englisch` der E2E-Suite entfällt.

**Type:** task

**Blocked by:** 40, 52

**Status:** needs-triage

## Abnahmekriterien

- [ ] `StartPage.test.ts`: Intro, Kartenzahl „3 Sessions“, „aus der Liste entfernen“ mit „Rückgängig“, Karte „Ordner nicht gefunden“ (377, 6985, 7006).
- [ ] `src/renderer/src/i18n.test.ts` (neu): `lang` am Dokument, die Oberfläche folgt einem Sprachwechsel (3925, Stufe `englisch`).
- [ ] E2E: 6985, 7006 und die Stufe `englisch` entfernt (`tests/e2e/sprache/englisch.e2e.mjs`, Einträge in `run.mjs` und `playwright.config.mjs`); 377 und 3925 gekürzt (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Die Stufe `englisch` braucht 25 s Wanduhr für einen Fall von unter einer Sekunde; was sie prüft, steht danach in `menu-template.test.ts` (Ticket 52), `language.test.ts` und diesem Test. Der Neustart mit gemerkter Sprache bleibt in der Stufe `sprache`.
