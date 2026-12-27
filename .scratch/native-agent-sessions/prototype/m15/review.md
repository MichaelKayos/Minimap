Method: dual-agent (A: designreview · B: technicalreview)

# M15 · Impeccable-Review vor der Überarbeitung

**Ausgangsstand vom 16. Dezember 2026 · 23/40 Punkte.** Der Clickdummy ist durch Ribbon, Projektnavigation und Git-Bezug klar als Minimap erkennbar. Vorschau und Versand sind getrennt. Der direkte Vergleich hilft bei der Prüfung. Die größte Schwäche sind die Zustandswechsel.

| Heuristik | Punkte | Nächster Punkt |
| --- | --- | --- |
| 1 Status | 2 | F1 F14 |
| 2 Verständlichkeit | 3 | F10 |
| 3 Kontrolle | 2 | F2 F6 |
| 4 Konsistenz | 2 | F5 F11 F13 |
| 5 Fehlervermeidung | 2 | F4 |
| 6 Wiedererkennen | 3 | F7 F12 |
| 7 Effizienz | 2 | F3 |
| 8 Reduktion | 2 | F4 F7 F17 |
| 9 Fehlerhilfe | 2 | F8 |
| 10 Hilfe | 3 | F9 |

## Priority Issues

F1 und F14 gefährden das Vertrauen in den Empfänger und seine Rechte. F2 verdeckt die Arbeitsfläche. F3 unterbricht Tastaturarbeit. F4 setzt den falschen Schwerpunkt beim Überschreiben.

## Nutzung und kleinere Befunde

Wer schnell zwischen Sessions wechselt, braucht vor dem Nachladen Klarheit über das Ziel. Bei Vergrößerung verdecken sich die Seitenbereiche. Bei Tastaturbedienung beginnt die Navigation nach einer Änderung wieder oben. Die Vorschau gibt Sicherheit, der vermeintliche Widerruf erzeugt Zweifel. Doppelte Inhalte und zehn gleichrangige Einstiege erhöhen den Suchaufwand. Die sieben Quelltexthinweise betreffen vier Radien, zwei Farben und eine Schriftgröße. Die Browserprüfung ergab 13 Hinweise auf dem Desktop und acht bei 390 px. Die Meldungen überlappen sich. Der Kontrasthinweis allein belegt keinen Verstoß.

## Fragen

Was braucht die Kurzansicht neben dem Editor? Wie lassen sich beide Fassungen einer strittigen Änderung gleichwertig anbieten?

## All Findings

| ID | P | H | Where | What | Fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P1 | H1 | Quellen | Eine neue Verknüpfung wirkt widerrufen. | Erstfreigabe, Verwendung und Widerruf unterscheiden. |
| F2 | P1 | H3 | Fensterwechsel | Bei 800 px bleiben nur 164 px zwischen den Seitenteilen. | Breitenwechsel beachten, nur eine überlagernde Fläche öffnen. |
| F3 | P1 | H7 | Tastatur | Reiterwechsel, Ablehnen, Rechteänderung und Senden verlieren den Fokus. | Fokus auf Reiter, nächste Prüfung, Feld oder Chat zurückführen. |
| F4 | P1 | H5 | Konflikte | Drei helle Aktionen bevorzugen teils die fremde Fassung. | Gleichwertige Optionen und eine eindeutige Bestätigung. |
| F5 | P2 | H4 | Zustand | Pausiert und abgeschlossen tragen Sessionfarben. | Statuswort neutral mit Symbol darstellen. |
| F6 | P2 | H3 | Änderungen | Ablehnen entfernt den Beitrag sofort. | Rückgängig bis zur nächsten Entscheidung anbieten. |
| F7 | P2 | H6 | Kurzansicht | Titel, Ziel und Verknüpfungen stehen doppelt im Editor. | Platz für die jeweilige Aufgabe verwenden. |
| F8 | P2 | H9 | Anlegen | Fehler folgt den Aktionsknöpfen ohne Feldbezug. | Feld fokussieren, Fehler direkt zuordnen. |
| F9 | P2 | H10 | Rundgang | Zehn gleichrangige Ziele und abgeschnittene Hinweise. | Schritte gruppieren, laufenden Hinweis umbrechen. |
| F10 | P2 | H2 | Chat | Agent wechseln startet tatsächlich eine neue Session. | Neue Session im Auslöser nennen. |
| F11 | P3 | H4 | Oberflächen | Schatten an Dialog, Hinweis und schmalen Seitenleisten. | Tonstufen und Konturen verwenden. |
| F12 | P2 | H6 | Ribbon | Einstellungen und Ausklappen ohne zugänglichen Namen. | Beschriften und Zustand kenntlich machen. |
| F13 | P2 | H4 | Dialoge | Dialog ohne Namen, Formularfelder heißen agent und r0. | Überschriften und echte Feldbezeichnungen verknüpfen. |
| F14 | P1 | H1 | Projektwechsel | Die Quellenansicht von Atlas kann noch auf die Minimap-Session wirken. | Empfänger samt Projekt und Arbeitskopie zeigen, bewusste Sessionwahl ermöglichen. |
| F15 | P3 | H4 | Gestaltungswerte | Abweichende Radien, Textfarbe und Titelgröße. | Lokale Ausnahmen auf bestehende Minimap-Werte zurückführen. |
| F16 | P2 | H4 | Inhalt | Nach H1 folgen Abschnittstitel als H3. | Abschnitte als H2 aufbauen. |
| F17 | P2 | H8 | Kontrast und Schrift | Browser meldet uneinheitliche Schrift und grauen Text auf Auswahlflächen. | Systemschrift verwenden und ausgewählte Einträge auf Kontrast messen. |

## Verbesserungspass

Der Prototyp trennt eine frische Verknüpfung von einem tatsächlichen Widerruf. Wer sich außerhalb der zum Arbeitsstand gehörenden Session befindet, wählt vor dem Öffnen von Quellen oder Kontext den Empfänger. Die Quellen sind nach Projekten gruppiert. Nachladen zeigt die Session, das Projekt und den Agenten. Beim Wechsel zu „Bearbeiten“ bleibt eine Bestätigungspflicht gemäß D21 erhalten, bis der Nutzer sie selbst entfernt.

Beim Vergleich teilen sich beide Fassungen eine Fläche. Die Aktionen sind gleich gewichtet. „Kombinieren“ öffnet den editierbaren Entwurf. Die zuletzt abgelehnte Änderung lässt sich zurückholen. Die rechte Seitenfläche zeigt neben dem Editor Aufgaben, Prüfbedarf mit Direkteinstiegen und Verlauf. Im Chat bleibt die vollständige Kurzansicht zugänglich.

Der Fokus bleibt am aktiven Reiter, am geänderten Recht oder nach dem Versand im Eingabefeld. Nach dem Ablehnen führt er zu „Rückgängig“. Fehlende Eingaben erhalten eine dem Feld zugeordnete Fehlermeldung. Beim Verkleinern schließen sich überlagernde Flächen. Escape schließt die geöffnete Schublade.

## Polishing

Die Gestaltung verwendet die vorhandenen Minimap-Systemschriften, neutrale Symbole und Wörter für den Lebenszyklus, Linien statt Schatten sowie die vorhandenen Radien und Farbvariablen. Überschriften, Bedienelemente im Ribbon und Dialoge haben eine klarere Hierarchie und zugängliche Namen. Die Rundgangsziele stehen in vier Gruppen. Schmale Fenster zeigen mehrzeilige Anleitungen und die Fassungen untereinander.

## Nachprüfung und Grenzen

Chromium über die lokale HTML-Datei. Geprüft wurden alle zehn Direkteinstiege auf 390 × 844 sowie die zehn Hauptabläufe auf dem Desktop. Beim Wechsel von 1440 auf 800 px blieben 756 px für die Arbeitsfläche statt 164 px. Mit 390 px Breite passten alle zehn Einstiege ohne horizontalen Überlauf von Dialog, Kopfzeile und Hauptinhalt.

Kontraststichprobe aus den berechneten Farben nach der Überarbeitung

| Text | Verhältnis |
| --- | --- |
| Metadaten der ausgewählten Zeile | 7,94 zu 1 |
| Primäraktion | 10,75 zu 1 |
| Abschnittstext | 15,99 zu 1 |
| Sekundärtext der Kurzansicht | 7,95 zu 1 |

Das sind Stichproben. Eine vollständige WCAG-Prüfung, eine Prüfung mit Screenreader und eine erneute unabhängige Bewertung stehen aus. Der Ausgangswert ist kein Nachher-Wert. Der Clickdummy simuliert den Zustand im Browser. Echte Berechtigungen, Dateikonflikte, Anbieterfähigkeiten und Speicherung sind hier nicht nachweisbar.
