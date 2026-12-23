# 65: Grund und Nachweis einer Entscheidung behalten

**What to build:** Der Freitext, den ein Mensch beim Bestätigen eingibt, bleibt im Laufjournal und im exportierten Bericht. Auf Wunsch schreibt ein Gate seine Entscheidung in ein Dokument des Projekts, ohne eine weitere Agenten-Session.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 4 · Einstieg `readDecision` in `src/shared/workflows/decision.ts` · verwandt: [40](40-menschliche-aufgaben-mit-arten-und-ausgaengen.md)

Als Prüfer möchte ich später nachlesen, warum ein Gate bestanden oder übersprungen wurde, auch auf einem anderen Rechner.

## Abnahmekriterien

- [ ] Journal und Bericht zeigen je Entscheidung Wahl, Werte, Freitext und Zeitpunkt.
  - Prüfung: standard · Test von Journal und Bericht · manual
- [ ] Geheimnisse im Freitext werden wie andere Werte abgewiesen.
  - Prüfung: critical · Test mit hinterlegtem Geheimnis · manual
- [ ] Ein Gate mit Zieldokument fügt genau eine Tabellenzeile an und überschreibt eine zwischenzeitliche Änderung nicht.
  - Prüfung: critical · Test mit geänderter Datei · manual

## Comments
