---
stage: verify
---
# 96: Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse

**Früher:** `technik/173`

**What to build:** Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 2.12, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7. **Was:** `shared/workflow/config.ts`, Fensterzustand, zuletzt geöffnete Umgebungen und die Auswahl für neue Sessions lesen mit Valibot statt mit Casts; ein Helfer für „ist ein Objekt“ statt drei. Ein Muster für Ergebnisse (`ok` mit Wert, sonst `reason` aus einer geschlossenen Menge), in `docs/architecture.md` beschrieben; neue Stellen folgen ihm, vorhandene bei Berührung.

## Abnahmekriterien

- [x] `as` in `src/shared/workflow/config.ts`: von 11 auf 0.
- [x] Die Regel steht in CLAUDE.md unter „Konventionen“ mit einem Beispiel.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Branch `pol/technik-173`):
  - `src/shared/workflow/config.ts` liest Spalten und Epics mit Valibot-Schemas (`columnSchema`, `epicSchema`), die Zuordnung über `mapStatuses` statt `Object.fromEntries(...) as Record`; Eingabe über `isRecord`. Fensterzustand (`window-state.ts`), zuletzt geöffnete Umgebungen (`recent-environments.ts`) und Auswahl für neue Sessions (`new-session-choices.ts`) lesen mit Schemas; neu `src/shared/util/lenient.ts` (`orUndefined`).
  - Ein Helfer „ist ein Objekt“: `isRecord` in `src/shared/util/as-object.ts`; der lokale in `config.ts` und `isPlainObject` in `adapters/app-data/index.ts` entfallen. `isObject` in `claude-data/transcript-lines.ts` (Typ `Json`) blieb: sonst vier Guards statt drei, jetzt zwei.
  - Muster für Ergebnisse in `docs/architecture.md` (Abschnitt „Fehler und Ergebnisse“) und `CLAUDE.md` (Conventions, mit Beispiel).
  - Zahlen: `as` (ohne `as const`) in `src/shared/workflow/config.ts` 11 auf 0 (`as const` in Zeile 29 bleibt). Casts in den anderen Dateien: `window-state.ts` 1 auf 0, `recent-environments.ts` 1 auf 0, `new-session-choices.ts` 1 auf 0, `as-object.ts` 1 auf 0, `app-data/index.ts` 0.
  - Ergebnis-Typen: nicht zusammengelegt, also keine Zählung (nicht verlangt, siehe Plan); die sieben Typen aus 90 bleiben.
  - Tests mit kaputtem Inhalt neu: Config (Nicht-Objekte, falsche Feldtypen in Spalten und Epics), Fensterzustand (kaputte Datei, falsche Typen), Auswahl für neue Sessions (kaputte Datei, falsche Typen), `isRecord`. Zuletzt geöffnete Umgebungen hatte schon einen.
  - Abweichung: Einträge in `environments.json` verlieren beim nächsten Schreiben Schlüssel außer `path` und `openedAt` (das Schema entfernt sie); die App schreibt keine anderen.
  - Nicht geprüft: `npm run check`, E2E, Fallow-Audit der Gesamtänderung außerhalb von `quality:change`.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Nach dem Review: `isObject` in `transcript-lines.ts` entfernt, `isRecord` ist jetzt wirklich der eine Objekt-Wächter (0732c107). `environments.json` verliert unbekannte Schlüssel beim nächsten Schreiben.
