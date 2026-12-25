# 06: Zählprotokoll der Autopilot-Läufe auswerten

**What to build:** Die Summen in `autopilot-run-counts.json` sind lesbar, damit sich beurteilen lässt, ob die Zeitgrenze von 120 Minuten passt. Heute schreibt Minimap sie nur.

**Type:** task

**Blocked by:** 04

**Status:** needs-triage

[Spec](../spec.md) · `src/shared/autopilot/run-counts.ts` (`readRunCounts`) · [Kennzahlen](../../../docs/wertstrom/metriken.md)

Die Datei hält je Ordner und Kalenderwoche (UTC) die Läufe je Ergebniswort und davon die über 60 Minuten, höchstens 52 Wochen. Tickets und Sessions stehen nicht darin. Wie lang ein Lauf genau war, sagt sie nicht; für die Grenze zählt, wie viele Läufe an ihr gestoppt wurden.

## Abnahmekriterien

- [ ] Es ist entschieden, wo die Zahlen erscheinen: als Befehl neben `npm run metriken` oder in der App. Vorschlag: ein Befehl, der nur liest.
  - Prüfung: review · Nutzer bestätigt · manual
- [ ] Die Ausgabe zeigt je Woche die Läufe je Ergebnis, den Anteil über 60 Minuten und den Anteil *an Grenze gestoppt*. Fehlende oder unlesbare Daten stehen als Wort da, nicht als 0.
  - Prüfung: standard · Unit-Test mit voller, leerer und beschädigter Datei · manual
- [ ] Es ist festgehalten, ab welchem Anteil und nach wie vielen Läufen die 120 Minuten neu entschieden werden.
  - Prüfung: review · Nutzer bestätigt die Schwelle · manual
- [ ] Die Zeile in `docs/wertstrom/metriken.md` nennt den Weg und steht auf „vorhanden“.
  - Prüfung: standard · Dokumentenvergleich · manual

## Comments
