# 14: Unvollständige Browserantworten am Adapter abweisen

**What to build:** Die tatsächlich genutzten Antworten mit Valibot am Adapter prüfen und geschlossene Fehlergründe liefern.

**Type:** task

**Status:** needs-triage

[IR-14](../specs/befunde.md) · P2 · Browser · Technische Schuld · 1–2 PT · Sicherheit hoch · Vor Merge nein

## Auswirkung

Ein fehlendes Feld kann eine Inspektion mit einem ungeklärten Fehler beenden.

## Ziel

Die tatsächlich genutzten Antworten mit Valibot am Adapter prüfen und geschlossene Fehlergründe liefern.

## Schritte zum Nachstellen

Dem Adapter eine erfolgreiche Antwort ohne nodeIds liefern. Die statische Typzusage schützt den Feldzugriff nicht.

src/main/adapters/electron/browser-guest.ts:274, guest-inspect.ts:46–55, guest-cdp.ts:15–16. AGENTS.md und docs/architecture.md verlangen geprüfte Fremddaten.

## Abnahmekriterien

- [ ] Fehlende, leere und falsch typisierte Knotenlisten liefern einen kontrollierten Grund ohne Ausnahme.
- [ ] Nach neuer Navigation gelingt eine gültige Inspektion. Keine neue parallele Browserabstraktion.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).
