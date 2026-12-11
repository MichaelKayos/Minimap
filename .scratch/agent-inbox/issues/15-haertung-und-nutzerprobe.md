# 15: Härtung, Plattformen und Nutzerprobe

**What to build:** Journeys A–G Ende zu Ende mit Neustart, Branchwechsel und Grenze; Sicherheit, Barrierefreiheit, Last und Windows/macOS geprüft; Nutzerprobe nach §10.

**Type:** task

**Blocked by:** 10, 11, 12, 13, 14

**Status:** needs-triage

Plan: [spec.md](../spec.md), §9.1, §9.2, §9.3, §10, MI-09, MI-11.

## Abnahmekriterien

- [ ] e2e A–G mit Ersatz-Runtime, einschließlich App-Neustart, Branchwechsel (Baseline) und Grenze.
- [ ] Fremde Umgebung, Symlink, unsichere Referenz, gefälschte Systemnachricht oder nicht freigegebene externe Datei startet nichts (MI-11).
- [ ] Messziele aus §9.3 auf Windows und macOS gemessen (100 Chats, 10.000 Nachrichten) und mit Werten berichtet, nicht behauptet.
- [ ] Tastatur und Screenreader für Liste, Verlauf, Frage, Composer und Dialoge geprüft.
- [ ] Nutzerprobe mit den Szenarien aus §10; Befunde in der Spezifikation.
- [ ] `npm run check` und relevante e2e grün; bestehende Qualitäts-Gates nicht abgeschwächt.

## Comments
