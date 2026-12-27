# 01: Grilling Erweiterungen: Plugin-Architektur nach Obsidian-Vorbild entscheiden

**What to build:** Die offenen Entscheidungen der Plugin-Architektur auf Grundlage der Feature-Discovery-Research im Grilling klären und als Spezifikation, ADR und Tickets festhalten. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** resolved

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Research gelaufen und validiert (Empfehlung reshape, Vertrauen mittel; Zusammenfassung unter `research/plugin-architektur/`).
- [x] 28 Entscheidungen im Grilling getroffen und in [spec.md](../spec.md) festgehalten.
- [x] Abweichung von der Research als [ADR 0021](../../../docs/adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md) begründet.
- [x] *Erweiterung*, *Kern-Erweiterung*, *Erweiterungs-Host* im `GLOSSARY.md`.
- [x] Tickets 02–13 aus den Lieferstufen geschnitten.

## Comments

Grilling am 2026-12-13 in drei Runden plus Abschluss (Q1–Q28). Q1 wich bewusst von der Research ab: eine API für Kern und Nutzer, schwächere Abschottung, weil die Zielgruppe Entwickler sind. EXP-09 lief während des Grillings und stützte das Konfliktproblem (25 Merges mit Konflikten in gemeinsamen Registrierungsdateien).
