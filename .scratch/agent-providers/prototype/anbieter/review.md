Unabhängige Prüfungen · A – design_assessment · B – detector_assessment

# Minimap · Agent Providers · 6654c36a

## Design Health Score

23/40, akzeptabel. Stand vor der Überarbeitung am 12. Dezember 2026.

| Heuristik | Punkte | Nächster Punkt |
| --- | --- | --- |
| 1. Systemstatus | 2/4 | F2, F3 → 3 |
| 2. Sprache und Welt | 3/4 | F7, F12 → 4 |
| 3. Kontrolle | 2/4 | F4, F8 → 3 |
| 4. Konsistenz | 2/4 | F1, F3, F7 → 3 |
| 5. Fehlervermeidung | 2/4 | F1, F5, F6 → 3 |
| 6. Wiedererkennen | 2/4 | F5, F9, F10 → 3 |
| 7. Effizienz | 2/4 | F8, F9 → 3 |
| 8. Reduktion | 3/4 | F11, F13 → 4 |
| 9. Fehlerbehebung | 2/4 | F4, F14 → 3 |
| 10. Kontexthilfe | 3/4 | F5, F14 → 4 |

## Eigenständigkeit und Stärken

Die Vorschau am Diff, die offene Freigabe im Feld und der Vergleich von Terminal und Chat passen direkt zu Minimap. Der Entwurf überlebt den Abbruch der Anmeldung. Die letzte Kontrolle vor der Übergabe erlaubt gezieltes Schwärzen. An den Übergängen zwischen Konten und Schreibern fehlt diese Genauigkeit.

Der Quelldetektor meldete keine Treffer. In 15 Browseransichten zählte der Detektor wiederholt dieselben Elemente. Drei Sprünge der Überschriftenebene gehen auf F19 zurück. 18 Hinweise zu Grau auf Farbe bei 5,66:1 belegen keinen Kontrastfehler. Zwölf Hinweise zur flachen Typografie übersehen die Gewichtung der Schrift. 24 Hinweise zu verschachtelten Karten passen zum äußeren Rahmen in F15. Diff, Eingabe und Freigabe brauchen weiterhin eine funktionale Trennung.

## Priority Issues

1. **F6 · P1** Die Feldreihenfolge kehrt den Rückweg um. Die Sessionbeziehung muss die Befunde zur Quelle führen. $impeccable harden
2. **F1, F17 · P1** Falsches Konto und mitwandernde Schreibrechte gefährden die bewusste Auswahl. Pro Ziel binden und vor dem Start zeigen. $impeccable harden
3. **F2, F15 · P1** Der Nutzer sieht das Übergabeziel bei 700 px kaum. Den durchgehenden Workspace der App mit aktiver Kopfzeile verwenden. $impeccable adapt
4. **F3, F16 · P1** Veraltete Aktivitäten und Enter trotz laufendem Auftrag widersprechen der Zustandsanzeige. Ereignisse und Sendebedingungen gemeinsam anwenden. $impeccable harden
5. **F4, F5 · P1** Wechsel und Übergabe enden unklar. Dieselbe ID beim Wechsel, neue ID bei Übergabe und den aktuellen Freigabestand ausweisen. $impeccable clarify

## Belastung und Personen

Drei von acht Kriterien verfehlt. Portionierung, Auswahl und Arbeitsgedächtnis belasten bei 55 Sessions mit zwölf ähnlichen Titeln, sieben Statusoptionen und Identitätsvergleich über mehrere Dialoge. Die Dateifreigabe orientiert, der erhaltene Entwurf beruhigt und die Vorschau schafft Vertrauen. Die unsichtbare Zielsession schwächt den Abschluss.

Alex sucht #84 vergeblich. Sam verliert den Tastaturfokus in der Vorschau. Riley kann nach Escape nicht entscheiden, ob die Session frei ist. Lea prüft zwei Agenten parallel und würde die Befunde dem Prüfer selbst zuschicken.

## Weitere Beobachtungen und Fragen

Sichtbare Filter, verständliche Rechte und mehrzeilige Diffs entlasten häufige Arbeit. Soll im schmalen Fenster die Teilung oder ein expliziter Feldwechsel Vorrang haben? Soll bei einer verknüpften Prüfung die Rückgabe fest an die Quelle gehen oder umkehrbar sein?

## All Findings

| ID | P | H | Where | What | Fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P1 | 4,5 | HTML · Konto | Start zeigt Company, Terminal danach Personal. | Konto je Art auflösen und beibehalten. |
| F2 | P1 | 1 | HTML · Übergabe | Ziel bei 700 px erst ab y=851, fast vollständig hinter der Fußleiste. | Beide Köpfe und aktives Ziel sichtbar halten. |
| F3 | P1 | 1,4 | HTML · Raster | Frei erscheint neben offener Freigabe und unterbrochene Tests laufen laut Text noch. | Aktivität und Status gemeinsam aktualisieren. |
| F4 | P1 | 3,9 | HTML · Freigabe | Escape nach Freigabe erzeugt still unklaren Besitz. Keine konkrete Nachprüfung. | Freigegeben erhalten und unsicheren Besitz getrennt nachprüfen. |
| F5 | P1 | 5,6,10 | SPEC · Übergabe | Quelle, Neuanlage und Art bleiben unklar. | Quell-ID, Ziel, Konto und neue Session vor Versand nennen. |
| F6 | P1 | 5 | HTML · Vergleich | Rückweg nach Claude → Codex führt zu Codex MM–211 statt Claude MM–205. | Verknüpfung verwenden und Empfänger bestätigen. |
| F7 | P2 | 2,4 | SPEC · Status | Extern und Ungeklärt verdrängen eigentliche Aktivität. | Zugriff und Arbeit getrennt ausweisen. |
| F8 | P2 | 3,7 | HTML · Fokus | Vorschau verliert Fokus, Artwechsel springt zum Namen, Auswahl nur visuell. | Ziel fokussieren und Auswahl semantisch melden. |
| F9 | P2 | 6,7 | HTML · Suche | #84 findet null statt zwölf Sessions. | Ticketnotation erkennen. |
| F10 | P2 | 6 | HTML · Filter | Begriff verschwindet, keine Treffer wie leerer Ordner. | Suchbegriff anzeigen und Filter löschbar machen. |
| F11 | P2 | 8 | HTML · Kontext | Diff wird im Ziel zu Fließtext. | Zeilen und Codeblöcke erhalten. |
| F12 | P2 | 2 | HTML · Details | Rechte erscheinen als read. | Dieselbe Übersetzung wie im Startdialog verwenden. |
| F13 | P2 | 8 | HTML · Raster | 48 von 55 Titeln sind abgeschnitten. | Zwei Zeilen und Volltext per Fokus oder Maus anbieten. |
| F14 | P2 | 9,10 | HTML · Ziel | Fehlender Login, Version und Konto melden dieselbe Sperre. | Grund und Abhilfe am Entwurf anbieten. |
| F15 | P2 | 4 | HTML · Workspace | Runde Karten mit 12 px Abstand statt unmittelbar benachbarter Felder. | LayoutPane, SessionHeader und SplitDivider aus der App übernehmen. |
| F16 | P1 | 5 | HTML · Eingabe | Enter startet während eines Laufs eine zweite Nachricht trotz fehlendem Sendeknopf. | Tastatur und Knopf über dieselbe Bedingung prüfen. |
| F17 | P1 | 5 | HTML · Rechte | Schreibrecht des Terminals wechselt unbemerkt in den Chat. | Entwurfsoptionen pro Kombination halten. |
| F18 | P2 | 3 | HTML · Navigation | Klick auf offenes Feld verwirft die andere Hälfte der Anordnung. | Vorhandenes Feld aktivieren, Teilung erhalten. |
| F19 | P2 | 4 | HTML · Überschriften | Sessions h1 springt zu h3 im Knopf. | Kacheltitel als Text im Knopf auszeichnen. |

## Nachprüfung am 12. Dezember 2026

[Überarbeiteter Clickdummy](clickdummy.html) · [Rundgang](README.md) · [Entscheidung Q135](../../spec.md)

Die Bewertung oben gilt für die Ausgangsversion. Nach dem Durchgang wurden konkrete Abläufe überprüft. Eine erneute unabhängige Benotung steht aus.

| Messung bei 900 px Höhe | Vorher | Nachher |
| --- | --- | --- |
| 1280 px · nutzbare Höhe im Chat / Terminal | 512 / 483 px | 644 / 615 px |
| 1030 px · nutzbare Höhe im Chat / Terminal | 518 / 489 px | 644 / 615 px |
| 700 px · Oberkante der beiden Felder | 102 und 851 px | beide bei 44 px |
| 1280 px · Abstand / Eckenradius | 12 / 12 px | 0 / 0 px |
| 1280, 1030, 700 px · vollständige Kacheln im ersten Bildschirm | je 6 bei 181 px Höhe | je 6 bei 178 px Höhe |
| Suche nach #84 | 0 Treffer | 12 Treffer |

**Arbeitsbereich (F2, F15, F18).** Die Regeln aus LayoutPane, SessionHeader und SplitDivider entsprechen dem Stand von main bei ffd9aec9. Aktives Feld und Kopf folgen Fokus und Mausklick. Vorhandenes Feld erneut aufrufen, Teiler ziehen und mit der Tastatur verschieben geprüft. Die Felder schließen bei 1280, 1030 und 700 px horizontal und bei 600 px vertikal bündig aneinander an. Der Wechsel unter 641 px ist eine Entwurfsentscheidung für diesen Clickdummy. In den schmalen Feldern liegen Aktionen unter „…“.

**Kontrolle (F1, F3, F4, F7, F12, F16, F17).** Profilwechsel, getrennte Terminal- und Chat-Rechte, lokalisierte Rechte, Eingabe während eines Auftrags, Unterbrechung, Freigabe mit Escape, erneute Übernahme und Nachprüfung bei unklarem Besitz im Browser ausgeübt. Externe Aktivität ist zusätzlich als laufend gekennzeichnet. Bei unbestätigter Freigabe bleibt das Feld lesend. Der Prototyp simuliert die Rückmeldung, er ermittelt keinen echten Prozessbesitz.

**Übergabe (F5, F6, F11, F14).** Vorschau mit Quell-ID, neuer Session, Zielkonto, Art und Rechten geprüft. Übergabe mit geänderter Diff-Auswahl und Schwärzung durchgespielt. Ein übernommener Diff bleibt als Block erhalten. Bei der verknüpften Übergabe MM–205 → MM–211 führt die Rückgabe zu MM–205. Bei unabhängigen Sessions lässt sich die Richtung wechseln. Kontowechsel im Übergabeentwurf geprüft. Weitere Fehlergründe im Quelltext geprüft.

**Auffindbarkeit und Tastatur (F8, F9, F10, F13, F19).** Fokus auf der gewählten Art, Rückkehr zur Anmeldung nach Escape, Fokus beim Vorschauwechsel, sichtbarer Ticketfilter und Zurücksetzen geprüft. Im Raster sind zwei Titelzeilen reserviert. Beim Tabben auf den langen Titel in Feld acht waren 60 von 60 px Höhe sichtbar. Der Kacheltitel ist Text im Knopf. Der statische Detektor meldete nach der Überarbeitung keine Treffer. Die ursprünglichen 57 Laufzeitmeldungen wurden nicht neu gezählt.

**Grenzen.** Sichtprüfung mit lokalem Chromium bei 1280, 1030 und 700 px. Bei 600 px nur Geometrie gemessen. Keine Live-Konten, echten Zustellungen, Screenreader- oder Pakettests. Die Interaktion mit dem Browser wurde automatisiert und die Bilder gesichtet. Abnahme durch den Nutzer steht aus.
