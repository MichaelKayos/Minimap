# 160: Überblick über die Architektur und Rezepte für häufige Änderungen

**What to build:** `docs/architecture.md` auf einer Seite und `docs/howto/` mit Rezepten für häufige Änderungen, dazu ein Block „Konventionen“ in CLAUDE.md und veraltete Doku richtiggestellt.

**Type:** task

**Blocked by:** codebase-quality/71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.5. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 (Docs) und 4. **Was:** `docs/architecture.md`, eine Seite: Schichten, Ordner, was wohin gehört, welche Regel welches Werkzeug prüft. Dazu `docs/howto/` mit je einer kurzen Datei: Anfrage oder Ereignis hinzufügen, Port mit Adapter, Ansicht im Hauptbereich, gespeicherte Einstellung, Menübefehl mit Kürzel, Dialog, E2E-Fall, Feld am Ticket. Jedes Rezept nennt die Dateien in der Reihenfolge, in der man sie ändert. In CLAUDE.md ein Block „Konventionen“: Bezeichner englisch; Kommentare, Testnamen und Tickets deutsch; ein Muster für Ergebnisse statt Ausnahmen (aus Paket 2.12, bis dahin der heutige Stand); wo Tests und Fixtures liegen. Veraltetes richtigstellen: `docs/review/spec.md` Abschnitt 2.2 als überholt kennzeichnen und auf den Überblick zeigen; README und `docs/electron-testing.md` (fallow blockiert; drei Vitest-Projekte; Fixtures unter `fixtures/`; sechs Bilder).

## Abnahmekriterien

- [ ] Ein Unteragent ohne Vorwissen fügt nur mit `docs/architecture.md` und dem Rezept eine Probe-Anfrage hinzu (Arbeitsbaum, wird verworfen) und meldet, was fehlte; die Lücken sind geschlossen.
- [ ] Jede Pfadangabe in den neuen Dateien zeigt auf eine vorhandene Datei (Skript oder Test).
- [ ] CLAUDE.md verweist auf beide; es bleibt kurz.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
