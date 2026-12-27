# 13: Pipeline

**What to build:** Der Reiter „Pipeline“ der Seite eines Releases startet mit „Release-Entwurf starten …“ den Release-Workflow für die Version des Releases und zeigt seinen Stand.

Plan: [Releases](../spec.md) · Entscheidungen D19, D25, D28. Clickdummy: Reiter „Pipeline“ in `ReleaseSeite.vue` (Zustände `#pipeline-start`, `#pipeline`).

**Anforderungen:** A8

**Type:** task

**Blocked by:** 04, release-workflow/04

**Status:** needs-triage — wartet auf release-workflow/04 (D28)

Nicht in diesem Bau. Vor dem Bau zu klären (Spec, „Offen für später“ 1): wie die App einen Workflow startet (`GitHubClient` liest und wiederholt heute nur Läufe eines Pull Requests), und ob Tag und Commit in die Release-Datei kommen. Die Kriterien unten sind ein Entwurf.

## Abnahmekriterien

- [ ] „Release-Entwurf starten …“ nennt Version, Commit und was der Lauf tut, und startet `pakete.yml` mit der Art „Release-Entwurf“ erst nach der Bestätigung.
  - Prüfung: critical · Test mit Fake des GitHub-Zugangs: ohne Bestätigung kein Aufruf; in der echten App von einem Menschen bestätigt · manual
- [ ] Der Reiter zeigt den Stand des Laufs als Wort (läuft, fertig, fehlgeschlagen) mit seinen Schritten und einem Verweis auf den Lauf.
  - Prüfung: standard · Komponententests je Stand · manual
- [ ] Ohne Zugang zu GitHub oder ohne Recht steht der Grund da, und nichts wird gestartet.
  - Prüfung: standard · Komponententests je Grund · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-24 · Angelegt beim Schneiden; wartet nach der Entscheidung des Nutzers auf `release-workflow/04` (D28).
