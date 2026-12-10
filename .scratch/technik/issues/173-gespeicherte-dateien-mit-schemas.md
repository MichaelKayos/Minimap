# 173: Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse

**What to build:** Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.12, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7. **Was:** `shared/workflow/config.ts`, Fensterzustand, zuletzt geöffnete Umgebungen und die Auswahl für neue Sessions lesen mit Valibot statt mit Casts; ein Helfer für „ist ein Objekt“ statt drei. Ein Muster für Ergebnisse (`ok` mit Wert, sonst `reason` aus einer geschlossenen Menge), in `docs/architecture.md` beschrieben; neue Stellen folgen ihm, vorhandene bei Berührung.

## Abnahmekriterien

- [ ] `as` in `src/shared/workflow/config.ts`: von 11 auf 0.
- [ ] Die Regel steht in CLAUDE.md unter „Konventionen“ mit einem Beispiel.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
