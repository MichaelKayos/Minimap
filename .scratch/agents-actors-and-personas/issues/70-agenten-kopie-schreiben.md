# 70: Agenten-Dateien auf Klick schreiben, aktualisieren und entfernen

**What to build:** Der Hauptprozess zeigt je Agent und Ziel den Zustand und den Diff und schreibt, aktualisiert oder entfernt erst nach Bestätigung, gegen den gelesenen Stand.

**Type:** task

**Blocked by:** 69

**Status:** ready-for-agent

Plan: [Agenten nach außen](../specs/agenten-nach-aussen.md) · G1, G2, G6, G8, G9, G13 · Muster `src/main/ipc/routes/mcp-project.ts` (`files.update` mit `expect`)

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Vertrag mit Stand je Agent und Ziel samt Diff, und Schreiben nach Bestätigung (Muster `mcp-project.*`, ADR 0028); die Umgebung ist die des Fensters.
  - Prüfung: standard · Unit-Test am Hauptprozess mit `memoryFiles` · manual
- [ ] Anlegen überschreibt nie (`expect: 'absent'`); Aktualisieren und Entfernen nur mit Marker und gegen den gezeigten Stand (`changed`).
  - Prüfung: standard · Unit-Test · manual
- [ ] Entfernen löscht nur die Datei, leere Ordner bleiben; eine *verwaiste* Kopie wird nur auf Klick entfernt, nie mit dem Profil.
  - Prüfung: standard · Unit-Test · manual
- [ ] „Alle speichern …“ schreibt alle gewählten Kopien nach einem gemeinsamen Diff; scheitert eine, bleiben die anderen geschrieben und die eine nennt ihren Grund.
  - Prüfung: standard · Unit-Test mit einem scheiternden Ziel · manual
- [ ] Nur Ordner im Projekt, nie unter `~`; keine Änderung an `.gitignore`.
  - Prüfung: standard · Unit-Test · manual
- [ ] Nichts geschieht beim Öffnen, beim Start oder beim Speichern eines Profils (Test).
  - Prüfung: standard · Unit-Test · manual
- [ ] Die Sperrliste der Erweiterungs-API gilt weiter: Erweiterungen schreiben diese Dateien nicht.
  - Prüfung: standard · Lint-Test der Sperrliste · manual

## Comments

20.12.2026 · Grilling G1 bis G15 angenommen. Übergabe an den Autopilot.
