# Agents und Inbox · unabhängige zweite Review

16. Dezember 2026 · Vorlagen und Native-Session-Composer sind noch nicht Teil der Prüfung. Ausgangsstand 71dd23ca7.

**29/40 · gut.** Vorher 30/40. Bei zwei unterschiedlichen Prüfern ist der Unterschied von einem Punkt kein belastbarer Abwärtstrend.

| # | Heuristik | Vorher | Jetzt | Nächster Punkt |
|---|---|---:|---:|---|
| 1 | Systemstatus | 3 | 3 | F1, F2 · Auswahl sichtbar machen |
| 2 | Alltagssprache | 3 | 3 | F4 · Profile und Akteure unterscheiden |
| 3 | Kontrolle | 3 | 4 | Erhalten |
| 4 | Konsistenz | 2 | 3 | F2, F6 · Auswahl und Oberfläche |
| 5 | Fehlerprävention | 3 | 3 | F3 · Bearbeitungsbezug benennen |
| 6 | Wiedererkennung | 3 | 2 | F1, F4, F5 · Kontext erhalten |
| 7 | Effizienz | 3 | 3 | F1 · Direkt zum Detail |
| 8 | Visuelle Ruhe | 3 | 3 | F5, F6 · Profilliste und Farbton |
| 9 | Fehlerbehebung | 4 | 2 | F3 · Gefiltertes Profil |
| 10 | Orientierung | 3 | 3 | F4 · Ziel der Ansichten |

## Spezifität, Stärken und Risiken

Die Freigabe mit benanntem Empfänger, ausgewähltem Kontext und begrenztem Umfang, der direkte Schreibfokus und die statusbezogene Auftragsliste sind produktspezifisch. Der Profilwechsel bewahrt Entwürfe. Der schwächste Moment bleibt der scheinbar wirkungslose Klick im schmalen Teamverzeichnis.

Die kognitive Last ist im Profil und bei der Freigabe niedrig, in der Verwaltung wegen der Auswahlmenge moderat. Wer mit Tastatur arbeitet, sieht das ausgewählte Detail nicht zuverlässig. Wer zwischen vielen Agents wechselt, muss in einer langen Liste suchen. Bei null Treffern droht eine Änderung am zuvor ausgewählten Profil.

## Befunde vor der Überarbeitung

| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1 | P1 | 1,6,7 | #team bei 640px | Detail unterhalb des sichtbaren Ausschnitts | Fokus, Sicht und Rückweg zur Zeile |
| F2 | P2 | 1,4 | Team und Verzeichnis | Fehlende Auswahlmarkierung | Zustand sichtbar und zugänglich machen |
| F3 | P2 | 5,9 | #actors | Bei null Treffern bleibt Alex bearbeitbar | Name und Filterstatus direkt am Editor |
| F4 | P2 | 2,6,10 | Navigation | Unklare Benennung der KI-Profile | Begriff für Verwaltung klären |
| F5 | P2 | 6,8 | #agents&stress | Häufiger Wechsel in langer Liste | Letzte Profile schneller anbieten |
| F6 | P3 | 4,8 | Composer | Warmgrau neben blaugrauen Feldern | Mit dem nativen Composer abgleichen |

## Gestaltungsfragen

Soll die schmale Teamansicht zum Detail springen? Wie soll die Profilverwaltung heißen? Welche Position soll der Composer beim Wechsel behalten?

## Seit der ersten Review

| ID alt | Ergebnis | Beleg |
|---|---|---|
| F1 | teilweise behoben | Direktchat klarer, Verwaltung noch mehrdeutig |
| F2 | behoben | Optionaler Betreff und Titel aus erster Zeile |
| F3 | behoben | Gesprächsstatus bei Profilen |
| F4 | behoben | Scan im Studio klären und Nachricht senden getrennt |
| F5 | teilweise behoben | Acht statt vier Profile und Suche, längere Wechsel bleiben |
| F6 | behoben | Einheitliche Seitenüberschriften |
| F7 | behoben | Auswahl folgt der sichtbaren Vorschau |
| F8 | behoben | Filter und Fokus nach Ungelesen erhalten |

24 Ansichten ohne horizontalen Seitenüberlauf oder Konsolenfehler. Von 90 CLI-Treffern entfielen 79 auf eingebettete Vorgängeransichten. Kein Hinweis auf einen Sendefehler.

## Nachprüfung der Änderungen

Zwei neue Subagents bewerteten den Ausgangsstand unabhängig und ohne frühere Bewertungen. Die Punktzahlen gehören zum Stand vor den folgenden Änderungen. Es gibt keine nachträglich geschätzte Bewertung.

- **F1 und F2** · Auf schmalen Flächen führt eine Auswahl zum Detail mit Rückweg zur auslösenden Zeile. Team und Verzeichnis kennzeichnen dieselbe Auswahl.
- **F3 und F4** · Das Formular nennt das bearbeitete Profil und zeigt an, wenn es außerhalb der Treffer liegt. „KI-Profile“, „Akteure & Teams“ und „Direktchat“ sind getrennte Ziele.
- **F5** · Bei großen Listen stehen zuletzt verwendete Profile weiter oben. Die Suche bleibt über den scrollbaren Treffern.
- **F6** · Die gemeinsame Composer-Farbe der nativen Session bleibt bewusst erhalten. Eine abweichende Einzelfarbe für den Profilchat würde die gemeinsame Gestaltung aufbrechen.

Beim Vergleich mit langen Profilnamen und beim Wechsel aus einem Gespräch verschob sich der Composer. Die geänderte Ansicht hält die Texteingabe unten fest und scrollt den Inhaltsbereich darüber. Browserproben bei 390, 700, 1030 und 1280 Pixeln prüften die Position, den Erhalt der Entwürfe und die Trennung von Eingabe, Vorlage und Versand. [Profil öffnen](../../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0).
