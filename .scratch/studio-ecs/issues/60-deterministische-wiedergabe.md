---
stage: verify
---

# 60: Entscheidungen mit aufgezeichneten Eingaben wiederholen

**What to build:** Speichere eine datensparsame Prüfspur mit Definition, Fakten, Parameterstand und Ergebnis. Die Wiedergabe verwendet die gespeicherte Grundlage ohne neue Messung.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 08, 16, 53

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Wiederholung derselben Spur liefert dieselbe Trefferzeile und dasselbe Ergebnis in zwei frischen Prozessen.
  - Prüfung: critical · Ein identischer Eingabestand in zwei Prozessen trifft dieselbe Zeile · manual
  - Beleg: test · marking-replay.test.ts startet zwei getrennte Node-Prozesse und vergleicht die vollständigen Antworten derselben Spur. · 68bf09d3b
- [x] Fehlende Operatorversion oder unvollständige Eingabe wird als nicht wiederholbar angezeigt. Keine stillen Ersatzwerte.
  - Prüfung: critical · Eine fehlende Operatorversion bricht vor der Auswertung ab · manual
  - Beleg: test · Fehlende Fakten, unbekannte Versionen und fehlerhafte Eingaben liefern invalid. Eine abweichende Erwartung liefert mismatch. · 68bf09d3b
- [x] Keine Dateipfade, Seitentexte oder Agentenantworten im Export. Die Wiedergabe ruft weder Agent noch Prozess noch Schreibadapter auf.
  - Prüfung: review · Zählende Agenten- und Dateiadapter melden null Aufrufe · manual
  - Beleg: test · Die Aufzeichnung enthält ausschließlich die freigegebenen Felder. MarkingReplay.test.ts prüft den Vorgang ohne externe Aufrufe. · 68bf09d3b

## Comments

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

![Lokale Wiederholung der Prüfspur](assets/60-deterministische-wiedergabe-1.png)

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
