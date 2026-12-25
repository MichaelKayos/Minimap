# 124: Regel: Einstellungen nur über die Schicht

**What to build:** Eine Lint-Regel oder ein Grenztest stellt sicher, dass kein Modul außer dem Adapter der Schicht eine Einstellungsdatei liest oder schreibt.

**Type:** task

**Blocked by:** 120, erweiterungen/52, 133, 134, 135, 137, 138, 139, 140, erweiterungen/94

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 101, 131, 136

**Anforderungen:** A14

## Abnahmekriterien

- [ ] Greift ein Modul außerhalb des Adapters auf `settings.json`, eine Ablage der Schicht im Profil je Ordner oder eine Datei der Erweiterungs-Einstellungen zu, scheitert die Prüfung. Register von Erteilungen, Bestände und der Speicher für den Zustand der Oberfläche sind ausgenommen und stehen als Liste neben der Regel (E131, E136).
  - Prüfung: standard · Regeltest unter `tests/lint/` mit gutem und schlechtem Fall · manual
- [ ] `docs/architecture.md` nennt die Regel in der Tabelle der Prüfer.
  - Prüfung: standard · Zeile in der Tabelle · manual

## Comments
