# UX-Review Clickdummy Design Studio (Runde 1)

Stand 11.12.2026 · Grundlage: `.scratch/design-studio/prototype/design-studio/clickdummy.html`, Screenshots `shots/` (1280/1030/700 px, C01–C11, Stress), eigene Aufnahmen `shots-d/` (C11 bei 1030, Agenten-Chat bei 1280/380/320), `DESIGN.md`, `PRODUCT.md`, `GLOSSARY.md`, Spec Q1–Q22, `pr20/chat-patterns.md`.

**Kurzurteil:** Begriffe, Zustandsmodell und Fehlerwege sind stark, fast ohne Erklärtext. Das Layout trägt aber schon heute kaum: Bei 1280 px bleiben der Seite 440 px (Inhalt 408 px), bei 1030 px verdeckt die Schublade die Seite. Ein nativer Chat braucht mehr Breite als das 252-px-Terminal. Drei Spalten neben der linken Seitenleiste passen dann nicht mehr. Runde 2 muss die Rangfolge der Flächen festlegen und den Auftrag in den Chat verlegen.

## 1 Heuristiken nach Nielsen (0–4)

| # | Heuristik | Wert | Begründung |
|---|---|---|---|
| 1 | Sichtbarkeit des Systemzustands | 3 | Session-Status als Wort, Ziel- und Review-Zustand je Zeile; „Wartet“ steht aber nur in der Spalte, das Terminal zeigt nichts davon (C07). |
| 2 | Passung zur Sprache der Nutzer | 2 | Rückmeldung/Auftrag/Beleg tragen; `an-01@1`, `ho-01`, `r1`, `art-an-02`, „Score 72“ sind Dateisprache. |
| 3 | Kontrolle und Freiheit | 3 | Esc stufenweise, Zurückhalten, Widerrufen, Rückfrage beim Verwerfen; „Erledigen“ ist nur über „Wieder öffnen“ umkehrbar. |
| 4 | Konsistenz und Standards | 2 | Mehrere Primärknöpfe, Amber und Blau ohne Session-Bezug, Werkzeugleiste bricht je Modus anders um. |
| 5 | Fehlervermeidung | 3 | Nur lokale Dev-URLs, höchstens 8 Ziele, Senden erst bei *frei*, „Nur beobachten“ weist ab. |
| 6 | Wiedererkennen statt Erinnern | 2 | Bei 1030 px sind Seite und Rückmeldung nie gleichzeitig zu sehen; Auftragskarten zeigen keine Ziele. |
| 7 | Flexibilität und Effizienz | 3 | Elementliste, Umschalt+F10, Enter/Esc; kein direkter Weg von einer Rückmeldung zum Senden. |
| 8 | Ästhetik, Minimalismus | 3 | Ruhig, keine Schatten, keine Hinweissätze; aber Auftrag und Fortschritt stehen doppelt (Terminal und Spalte, C11). |
| 9 | Fehler erkennen und beheben | 3 | „Ziel fehlt“/„mehrdeutig“ mit Kandidaten und „Neu zuordnen“, Abweisungen mit Grund, Absturz mit „Neu laden“. |
| 10 | Hilfe und Dokumentation | 3 | Bewusst ohne Hilfe; Beschriftungen reichen, nur „Score“ und „Fassung“ bleiben unklar. |

Summe 27/40.

## 2 Kognitive Last

- **Sieben Flächen gleichzeitig:** linke Seitenleiste, Tableiste, Adresszeile, Modusleiste, Seite, Spalte mit zwei Reitern und zwei Filtern, rechte Seitenleiste. Bei Arbeitsfenstern von 1280 px ist das die Obergrenze; jede weitere Fläche (Chat-Composer, Freigabekarte) kostet Seite.
- **Vier Zustandsvokabulare an einem Gegenstand:** Review (*offen, zur Prüfung, erledigt*), Ziel (*gefunden, mehrdeutig, fehlt, nur Aufnahme*), Zustellung (*Wartet, Zugestellt*), Session (*frei, läuft …*). Dazu kommen mit dem Chat die Zustellungswörter der Inbox (*wartet, in Arbeit …*). „offen“, „Wartet“ und „wartet“ kollidieren. Die Trennung ist fachlich richtig (G3), braucht aber feste Orte: Review und Ziel an der Rückmeldung, Zustellung im Chat, Session-Status im Kopf.
- **Doppelte Lesepfade:** Nach dem Senden liest man den Fortschritt rechts im Terminal und das Ergebnis in der Spalte. Beides erzählt denselben Auftrag. Das verdoppelt die Suche nach „ist es fertig?“.
- **Gut:** Die Liste zeigt je Zeile genau ein Statuswort plus zwei graue Fakten. Das ist gut lesbar, auch im Stress-Datensatz mit 40 Einträgen.

## 3 Personas und Aufgaben

**Lena, Frontend-Entwicklerin, Laptop mit 1280 px, mehrere Sessions parallel.**
- *Erste Rückmeldung:* Reiter Studio → Kundenportal → „Elemente markieren“. Die Werkzeugleiste springt auf zwei Zeilen, „Kein Ziel“ bricht um (C03, C04). Klick auf „+ Neu“ → „Kommentar hinzufügen“ → speichern. Das klappt. Aber im Viewport „Desktop · 1440 × 900“ ist die Seite auf 28 % verkleinert, Text ist unlesbar. Mit „An Fläche anpassen“ bekommt sie 408 px und damit das Mobil-Layout. Eine Rückmeldung zum Desktop-Layout ist bei 1280 px praktisch nicht möglich.
- *Auftrag senden:* zwei Häkchen → „Auftrag erstellen …“ → Dialog → „Senden“. Das sind drei Schritte, verständlich. Der Dialog wiederholt nur, was schon ausgewählt ist, und zeigt den Dateitext. Mit Chat genügt der Composer.

**Tobias, Tech Lead, Windows-Laptop mit 150 % Skalierung (1030 px), prüft Ergebnisse.**
- *Ergebnisse prüfen (C11):* Aufträge → ho-01. Die Schublade verdeckt die Seite fast ganz; „Ansehen“ ist nötig, um den Marker zu sehen, dann ist die Agentennotiz weg. Jede Karte hat ein eigenes primäres „Erledigen“; bei 5 Rückmeldungen leuchten 5 Knöpfe. Ergebnis: Er erledigt blind aus der Notiz statt am Bild. Das widerspricht Q15 („Erledigen bleibt beim Nutzer“), weil die Prüfung faktisch nicht stattfindet.

**Mira, Product Designerin im Team, liest selten Terminals.**
- *Senden, während die Session läuft (C07):* „Wartet“ in Blau neben „läuft“ in Blau: zwei verschiedene Bedeutungen in derselben Farbe. Im Terminal steht nichts; sie weiß nicht, ob der Agent ihren Auftrag kennt.
- *Prüftab, Stufe 3 (C08):* Die Freigabe liegt im Auftragsdetail unter Aufnahmen, also unterhalb der Faltung. Nach der Freigabe erscheint ein Tab „Prüftab“ mit blauer Schrift. Das liest sie als „läuft“. Abweisungen stehen im Verlauf der Spalte, die Aktionen des Agenten rechts im Terminal. Sie muss zwei Orte verknüpfen, um zu verstehen, wer was getan hat. Widerrufen findet sie nur über den Auftrag, nicht am Prüftab selbst.

## 4 Befunde

### P0
1. **[HTML][SPEC] Die Bühne ist zu schmal.** 252 + 336 + 252 px Spalten lassen bei 1280 px 440 px. Ein Chat braucht mindestens etwa 340 px für Composer (Anhängen, Modell, Profil, Senden) und Freigabekarte; das Terminal hat heute 252 px. Der Agenten-Clickdummy bricht bei 320 und 380 px Fensterbreite nicht um, sondern schneidet rechts ab. Anhängen, Modell und Profil belegen schon etwa 310 px, Senden ist abgeschnitten (`shots-d/agent-320.png`, `agent-380.png`). Realistisch braucht der Chat 360–400 px. Damit blieben der Seite rund 310 px. Runde 2 muss die Rangfolge festlegen: Seite > Chat > Rückmeldungen > linke Seitenleiste.
2. **[SPEC] Zustellung durch Tippen ins Terminal kollidiert mit dem nativen Chat.** Q10, Q22 und der Glossareintrag „Auftrag“ legen fest, dass ein Verweis ins Terminal getippt wird. Mit nativem Chat ist der Auftrag eine Nachricht der Session. Neu zu entscheiden: Was ist die Zustellung? Was bedeutet „Wartet“ (Warteschlange am Composer)? Wie bleibt „nie zwei Prozesse in einer Session“ erhalten? Die Datei `handoffs/ho-NN.md` bleibt die Quelle der Wahrheit.

### P1
3. **[HTML] Regel „ein Primärknopf“ verletzt.** „Erledigen“ ist auf jeder Ergebniskarte primär (C11). In den Modi Markieren sind „Kommentar hinzufügen“ in der Leiste und „Auftrag erstellen …“ in der Fußzeile gleichzeitig primär, beide deaktiviert (C03, C04).
4. **[HTML][SPEC] Farbe ist Status.** Amber steht für *zur Prüfung*, *mehrdeutig* und den Review-Marker (`.w-review`, `.w-ambig`, `.marker.review`). Blau steht für „Wartet“ (`.w-wait`) und den Tab „Prüftab“ (`.check`). DESIGN.md reserviert beide Farben für den Session-Status. Zu entscheiden ist, ob *zur Prüfung* als „braucht dich“ gilt; dann Amber mit genau diesem Wort, sonst neutral (Gewicht und Text). Für *mehrdeutig* und *Wartet* neutral, für den Prüftab eine Beschriftung statt Farbe.
5. **[HTML] Prüfen ohne Bild.** Bei 1030 px liegt die Schublade über der Seite (`c11-1030.png`). Das Prüfen nach Q15 braucht Ergebnis und Seite nebeneinander.
6. **[SPEC] Spalte „Aufträge“ verdoppelt den Chat.** Anweisung, Zustellung, Verlauf und Session stehen in beiden. Mit Chat entfällt der Reiter (siehe Abschnitt 5).
7. **[SPEC] Ort der Freigabe.** Laut `chat-patterns.md` stehen Freigaben inline am Gesprächsschritt. Die Prüftab-Freigabe sollte dort erscheinen, wo der Agent sie anfragt. „Widerrufen“ und der Umfang gehören zusätzlich als Wort in den Kopf des Prüftabs, nicht ins Auftragsdetail.

### P2
8. **[HTML] Werkzeugleiste springt.** Im Modus Markieren wächst sie auf zwei Zeilen, „Kein Ziel“/„Kein Bereich“ brechen um, „Marker“ rutscht nach unten (C04). Der Platz für den Zähler sollte fest reserviert sein, Moduswerkzeuge in eine einzige Zeile.
9. **[HTML] Dateisprache in der Oberfläche.** Statt `an-01@1`, `ho-01`, `r1`, `art-an-02`, „Score 72“ besser „Rückmeldung 01 · Fassung 1“, „Auftrag 01“ und „Aufnahme 02“; „Score“ als Rang („1. Vorschlag“).
10. **[SPEC] Schwelle der Schublade widersprüchlich.** Q11 nennt etwa 1100 px Fenster, README und CSS einen Container von 700 px. Eine Zahl festlegen, abhängig vom Chat (Abschnitt 5).
11. **[SPEC] Begriffe kollidieren.** „Chat“ und „Auftrag“ sind schon Inbox-Begriffe (GLOSSARY: Chat, Nachrichtenart Auftrag, Zustellung). Abgrenzen, bevor die Chat-Seitenleiste kommt. „Zugestellt“ sagt nicht, ob der Agent den Auftrag angenommen hat; der Chat kann das zeigen.
12. **[HTML] Adresse schneidet das Ende ab.** Bei 1030 px bleibt `.scratch/design-studio/`, der Dateiname fehlt. Die Mitte kürzen und den Dateinamen zeigen.

### P3
13. **[HTML] Überlappende Marker bei 28 %** (Stress: 40/39/36) sind nicht treffbar. Ab einer Dichte zu „+3“ bündeln.
14. **[HTML] Auftragsdialog:** „Session“ ist dort nicht änderbar und nicht verlinkt. Gut ist, dass der Dateitext eingeklappt ist.
15. **[SPEC] Chat-Clickdummy mit Sprechblasen und Avataren:** DESIGN.md verbietet sie („Don't make it look like a chat app“). Die Chat-Seitenleiste sollte der Leseansicht folgen, nicht Blasen.

## 5 Wohin gehören Auftrag und Ergebnisse?

**Ist die Spalte mit dem Chat überflüssig?** Nur zur Hälfte.
- **Aufträge → in den Chat.** Ein Auftrag ist eine Nachricht an die Session: Anweisung plus Chips der Rückmeldungen („01“, „02“, Aufnahme). Gesendet wird er wie jede Nachricht über den Composer; der Dialog „Auftrag erstellen“ entfällt. Ist die Session nicht *frei*, steht er als „Wartet · Zurückhalten“ über dem Composer. Fortschritt und Rückfragen stehen im Chat, ebenso die Freigabe für den Prüftab als Karte an der Anfrage des Agenten. Die Datei `ho-NN.md` bleibt (Q6/Q14) und ist in der Nachricht verlinkt. Damit entfällt der Reiter „Aufträge“.
- **Rückmeldungen und Ergebnisse je Rückmeldung bleiben an der Rückmeldung**, neben der Seite. Dafür gibt es drei Gründe:
  - Q8: Eine Session dient mehreren Prototypen und ist austauschbar. Der Chat ist also nicht der Ort der Rückmeldungen.
  - Q15: Der Review-Status gehört dem Nutzer und wird am Bild geprüft, nicht chronologisch.
  - Q9: Ist die Session als Feld offen, zeigt die Seitenleiste keinen Chat. Die Rückmeldungen müssen trotzdem sichtbar sein.

  Die Agentennotiz erscheint im Detail der Rückmeldung unter dem Kommentar, mit „Erledigen“ (nicht primär) und „Wieder öffnen“. Im Chat steht nur eine Zeile, z. B. „Ergebnis: 2 Rückmeldungen zur Prüfung“; ein Klick filtert die Liste auf diesen Auftrag.
- **Verknüpfung in beide Richtungen:** In der Rückmeldung steht „gesendet in Auftrag 01“, ein Klick führt in den Chat. Ein Chip im Chat springt zur Rückmeldung und zum Marker.

## 6 Layout-Vorschlag Runde 2 (Chat in der rechten Seitenleiste)

Rangfolge: Seite ≥ 560 px > Chat 360–400 px > Rückmeldungen 300 px > linke Seitenleiste. Im Studio ist die linke Seitenleiste unter 1440 px standardmäßig eingeklappt. Die Prototypen erreicht man über „+“ in der Tableiste, mit dem Titelzeilenknopf holt man die Leiste zurück. Die Spalte lässt sich auf eine Leiste von 40 px einklappen, mit Zähler „3 offen“.

**1280 px**

```
+------------------------------------------------------------------------------+
| Titelzeile                                                 [Seitenleiste]    |
+--------------------------------------------+-------------+-------------------+
| [Kundenportal x] [Prüftab · beobachten x] +| Rückmeldun- | Clickdummy Kunden |
| < > o  Datei …/kundenportal/clickdummy.html| gen (3)     | frei              |
| Durchsuchen|Elemente|Bereich  Kein Ziel  ☐M| Diese Seite | ----------------- |
| +----------------------------------------+ | Offen+Prüf. | Du: Auftrag 01    |
| |                                        | | ☐ 01 „Kun…  |  [01] [02] [Aufn.]|
| |   Seite 600 px                          | |   zur Prüf. |  Überarbeite …    |
| |   Mobil 390 = 100 %                     | | ☐ 02 Filte… | 2 Arbeitsschritte |
| |   Desktop 1440 = 41 %                   | |   offen     | Ergebnis: 2 zur   |
| |                                        | | ☐ 03 Über…  |  Prüfung →        |
| |                                        | |   mehrdeut. | ----------------- |
| +----------------------------------------+ | 2 gewählt   | Wartet·Zurückh.   |
|                                            | [In Chat]   | [Nachricht …   ↑] |
+--------------- ~600 ----------------------+---- 300 ----+------ 380 --------+
```

„In Chat“ ist kein Primärknopf. Es legt die gewählten Rückmeldungen als Chips in den Composer. Der einzige Primärknopf der Ansicht ist „Senden“ im Composer.

**1030 px (Willkommen, nichts ausgewählt)**

```
+-----------------------------------------------------------------+
| Titelzeile                                       [Seitenleiste] |
+---------------------------------------+-------------------------+
| [Kundenportal x] +                    | Clickdummy Kundenportal |
| < > o  Datei …/clickdummy.html  [Fit] | frei                    |
| Durchsuchen|Elemente|Bereich     ☐M   | [Chat] [Rückmeldungen 3]|
| +-----------------------------------+ | ----------------------- |
| |                                   | | Du: Baue den Clickdummy |
| |  Seite 650 px                     | | Kundenportal nach …     |
| |  Mobil 390 = 100 %                | |                         |
| |  Desktop 1440 = 45 %              | | Clickdummy angelegt.    |
| |                                   | |  clickdummy.html →      |
| |                                   | |                         |
| +-----------------------------------+ | [Nachricht …         ↑] |
+---------------- ~650 ----------------+--------- 380 ------------+
```

Bei 1030 px teilen sich Chat und Rückmeldungen die rechte Seitenleiste als zwei Reiter. Die Seite wird nie verdeckt. Beim Prüfen steht der Reiter auf „Rückmeldungen“: Detail mit Agentennotiz rechts, Marker links. „In Chat“ wechselt auf den Reiter Chat mit den Chips im Composer. Ist die Session als Feld offen (Q9), bleibt nur der Reiter „Rückmeldungen“ mit Kopfzeile „Im Feld öffnen“. Ab 1440 px darf die linke Seitenleiste offen bleiben (252 + 560 + 300 + 380 ≈ 1490).

**Zu prüfen in Runde 2:**
- Composer bei 360 px mit drei Chips
- Freigabekarte des Prüftabs im Chat
- „Wartet“ über dem Composer
- Reiterwechsel ohne Verlust der Auswahl
- Screenshots bei 1280, 1030 und 1440 px
