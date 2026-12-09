# 28: Eine neue Datei entsteht ohne den atomaren Weg

**What to build:** Eine neue Datei entsteht ohne den atomaren Weg.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.1. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Eine neue Datei entsteht ohne den atomaren Weg. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.1. **Was:** `createExclusiveAt` schreibt Text über Temp-Datei, `fsync` und `link()` wie `expect: 'absent'`; `wx` bleibt nur der Rückfall ohne harte Verweise.

## Abnahmekriterien

- [ ] Ein Test liest während des Anlegens und sieht die Datei entweder gar nicht oder ganz; er scheitert vor der Änderung.
- [ ] Ein Fall in `fixtures/files/` beschreibt das Verhalten; die Konformität läuft gegen den echten Adapter.
- [ ] Tickets, `spec.md`, `workflow.json`, Vorlagen und Dateien der Einrichtung gehen über diesen Weg (Aufrufer im Ticket gelistet).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
