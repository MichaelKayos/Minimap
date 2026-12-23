Method: dual-agent (A: visual · B: technical)

# Native Pull Requests · Review vor dem Polishing

**22 von 40 Punkten** im Modus Operate. Die Branchrichtung, eingerückte Folge-PRs und Worktree-Bezüge machen den Entwurf als Minimap erkennbar. A ist gut zum Sichten, B für tägliche Wechsel und C für die Entscheidung. Die schrittweise Wiederaufnahme bei Speicherfehlern und das separate Bestätigen des Rebase geben Sicherheit.

| Heuristik | Punkte | Nächster Punkt |
|---|---|---|
| Systemstatus | 2/4 | F2, F6 |
| Praxisnähe | 3/4 | F7 |
| Kontrolle | 2/4 | F3, F8 |
| Konsistenz | 2/4 | F9, F10, F20 |
| Fehlervermeidung | 2/4 | F1, F4 |
| Wiedererkennen | 2/4 | F11, F12 |
| Effizienz | 2/4 | F5, F13 |
| Gestaltung | 2/4 | F14, F15, F21 |
| Fehlerbehebung | 3/4 | F16, F17 |
| Hilfe | 2/4 | F18, F19 |

## Priority Issues

1. F1, F13 · In B kann #41 allein links stehen, während rechts #42 zur Freigabe angeboten wird. Auswahl synchronisieren und Detail am schmalen Fenster sichtbar öffnen. Impeccable adapt.
2. F2 · Ein freigegebener PR wirkt trotz Blockade bereit. Grund und Sprung zur Diskussion am Entscheidungsort anbieten. Impeccable clarify.
3. F3, F5 · Kontext und Fokus gehen nach Navigation oder Kommentar verloren. Variante und Tastaturziel erhalten. Impeccable harden.
4. F4 · Vor der Veröffentlichung bleibt unklar, was gesendet wird. Ziel und tatsächlichen Text zeigen. Impeccable clarify.
5. F14 · Der Wechsler verdeckt die Merge-Zeile. Außerhalb der Arbeitsfläche platzieren. Impeccable layout.

## Bedienung

Bei sechs PRs, vier Reitern und fünf gleichzeitigen Aktionen in B sind Auswahl und nächste Aufgabe schwer zu erkennen. Alex verliert beim Wechsel zum nächsten PR in C die Ansicht. Sam muss nach dem Kommentar den Tastaturweg erneut beginnen. Riley könnte den falschen PR bearbeiten. Eine Entwicklerin mit parallelen Agenten findet #39 in der statischen Liste nicht wieder. Der Überblick in C ist der stärkste Moment. Widersprüchliche Aktionen mindern das Vertrauen vor dem Merge.

Der Detektor meldete zwölf Stellen. Acht Abweichungen von der Gestaltungsskala in Zeilen 8, 11, 15, 16, 19, 23 und 24. Vier Fehlalarme zu schwarzer Schrift und Kontrast in Zeilen 23 und 30 durch berechnete Stile widerlegt. Chromium zeigt #ebeff5.

## Gestaltungsfragen

Welche Variante eignet sich für den Einstieg? Was zeigt die Detailseite, wenn der gewählte PR aus dem Filter fällt?

## All Findings

| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1|P1|5|B · Filter|Die Auswahl bleibt beim ausgefilterten PR stehen.|Detail an Treffer binden. |
| F2|P1|1|Freigabe|Die Blockade fehlt im Kopf.|Blockierende Diskussionen neben Status nennen. |
| F3|P1|3|C · Rückweg|Liste wechselt zu A oder öffnet gar nicht.|C beibehalten. |
| F4|P1|5|GitHub|Zu sendender Inhalt fehlt.|Ziel und Inhalt vorab zeigen. |
| F5|P1|7|Tastatur|Nach Änderungen landet der Fokus auf BODY.|Auslöser oder sinnvolles Folgeziel fokussieren. |
| F6|P2|1|Navigation|Die Zahl ist mehrdeutig.|Prüfbedarf benennen und filtern. |
| F7|P2|2|Feedback|Die Korrektur erstellt überraschend einen Commit.|Folgen erklären und bestätigen. |
| F8|P2|3|Stapel|Zuklappen entfernt Filter.|Steuerung bei Filterung ausblenden. |
| F9|P2|4|C · Umfang|Beschreibung, allgemeiner Kommentar und Commits fehlen.|Zugänge ergänzen. |
| F10|P2|4|Status|Entwurf wirkt dringlich, Abschluss wie Freigabe.|Neutrale Bezeichnungen und gezielte Signale verwenden. |
| F11|P2|6|Statusfilter|Zwei Zustände fehlen.|Alle Zustände anbieten. |
| F12|P2|6|Verlauf|Zuletzt geöffnet ist statisch.|Öffnungsfolge führen. |
| F13|P1|7|B · 800 × 720|Detail beginnt bei y=826.|Schmal zwischen Liste und Detail navigieren. |
| F14|P1|8|Varianten|Wechsler verdeckt Merge-Aktion.|Eigenen Bereich vorsehen. |
| F15|P2|8|Detail|Zwei Primäraktionen konkurrieren.|Nächsten Schritt hervorheben. |
| F16|P2|9|Kommentar|Leere Eingabe bleibt unerklärt.|Validieren und Textfeld benennen. |
| F17|P2|9|Anlage|Sammelfehler bei Titel und Branch.|Feldbezogene Meldung und Fokus. |
| F18|P2|10|Merge|Blockade muss gesucht werden.|Sprung zur Diskussion. |
| F19|P2|10|Merge|Strategie ist unbeschriftet.|Label und Auswirkung erläutern. |
| F20|P2|4|Dialoge|Zugängliche Namen fehlen.|Überschriften zuordnen. |
| F21|P3|8|Skala|Acht Abweichungen bei Radien, Farbe und Schrift.|Designwerte übernehmen. |

## Nach der Überarbeitung

Der Nutzer hat A als Einstieg bestätigt. Alle drei Varianten bleiben über die Kopfzeile und Pfeiltasten erreichbar. In B wechselt die Auswahl bei einem Filterwechsel zum ersten Treffer, wenn der bisherige PR entfällt. Ohne Treffer ist der Detailbereich leer.

| Bereich | Befunde | Umsetzung |
|---|---|---|
| Auswahl und Navigation | F1, F3, F6, F8, F11–F13 | Filter und Detail folgen derselben Auswahl. „Zu prüfen“ öffnet die passende Liste. Suche über Titel, Nummer und Branch. Schmale Fenster öffnen direkt das Detail. |
| Review | F2, F7, F9, F18 | Die Blockade ist in Kopf und Liste sichtbar. Die Aktion führt direkt zur Diskussion. Die Schaltfläche nennt die Folgen der Korrektur. C enthält Beschreibung, Diskussion und Commits. |
| Bestätigungen | F4, F19 | Die GitHub-Vorschau enthält Ziel und ausgehenden Text. Die Strategieauswahl erklärt die Wirkung vor dem Merge. |
| Bedienung | F5, F16, F17, F20 | Fokus nach Dialogen und Reiterwechsel, benannte Dialoge, Validierung an der Eingabe und Rückmeldung über einen Statusbereich. |
| Erscheinung | F10, F14, F15, F21 | Variantenwahl in der Kopfzeile, nächste Aktion hervorgehoben, Status als Wort, neutrale Entwürfe und Abschlüsse, Maße aus dem Designsystem. |

**Geprüft im lokalen Chromium-Prototyp** bei 320, 390, 800, 1024, 1120, 1280 und 1440 Pixeln Breite je Variante. Zusätzliche Durchläufe für Tastatur, lange Eingaben, Speichern mit Wiederholung, leere Trefferliste, Review mit blockierender Rückmeldung, lokale Checks, beide Merge-Strategien, Rebase eines Folge-PRs und GitHub-Verknüpfung. Der abschließende Impeccable-Scan mit `--changed` lieferte eine leere Liste ohne Dateizählung.

**Grenzen** Die Ausgangswertung wurde nicht erneut erhoben. Die Arbeitsabläufe sind simuliert. Ein Test mit Screenreader und die menschliche Abnahme der Gestaltung stehen aus.
