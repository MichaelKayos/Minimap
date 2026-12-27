# Codex im Minimap-Projekt

Die [Projektregeln](../../AGENTS.md) und der [Wertstrom](../wertstrom.md) gelten auch hier. Die vier Projektskills sind getrennte Einstiege. Wähle nur den passenden. Claude Code arbeitet weiter mit seinen eigenen Skills.

## Auftrag und Übergabe

- Beim Einstieg zuerst den Auftrag und den aktuellen Stand prüfen. Bei bestehender PR den [PR-Ablauf](pull-requests.md) und den zugehörigen Datensatz lesen. Bei einem Ticket die Kriterien, Blocker und die verknüpften Anforderungen prüfen. Nur die fehlenden Informationen nachladen.
- Profil aus dem Wertstrom mit der vorhandenen Entscheidung abgleichen. `fast` setzt einen bekannten, umkehrbaren Eingriff ohne Änderung an Verträgen, Daten oder Rechten voraus. Bei unklarer Einstufung die Entscheidung einholen. Die Prüfpflichten folgen dem bestätigten Profil.
- Pro Auftrag einen verantwortlichen Bearbeiter benennen. Nur ausdrücklich beauftragte unabhängige Teile mit getrennten Schreibbereichen delegieren. Vor paralleler Arbeit freie Ressourcen messen. Keine laufenden Sessions übernehmen.
- Zunächst Fundstellen und Dateilisten ansehen. Pflichtlektüre und lokale Bereichsregeln vollständig beachten. Bei langen Läufen zunächst Status, Befehl, Exitcode und den ersten vollständigen Fehler lesen. Weitere Details gezielt nachladen. Vorgeschriebene Fehlerbelege im Ticket sichern. Wartende Prüfungen nicht erneut starten.
- Bei Phasenwechsel oder erster Kontextverdichtung die Übergabe prüfen. Eine laufende Fehlersuche im selben Kontext fortsetzen, wenn die bisherigen Befunde dafür nötig sind. Unabhängige Reviews mit separatem Auftrag und Diff beginnen. Keine Sitzung automatisch beenden.
- Den bestehenden PR-Eintrag verwenden, wenn seine Pflege zum Auftrag gehört. Sonst die Übergabe in der Antwort geben. Keine parallele Statusdatei anlegen.

```md
- Ziel, Anforderungs-IDs, Profil und ausgeschlossene Änderungen
- Basis, geprüfter Commit, offene Änderungen und betroffene Pfade
- Entscheidung und Begründung
- Prüfbefehl, Ergebnis und Beleg, offene Risiken
- Nächster einzelner Schritt und verantwortlicher Bearbeiter
```

## Modellwahl bei Delegation

Vor jeder erlaubten Delegation die aktuell verfügbaren Modelle, ihre Stärken und unterstützten Denkstufen prüfen. Nutzervorgaben und Laufzeitbeschränkungen haben Vorrang. Pro Teilauftrag das sparsamste Modell wählen, das die Aufgabe zuverlässig lösen kann. Keine Modellnamen fest verdrahten.

| Teilauftrag | Modell und Denkaufwand |
|---|---|
| Fundstellen sammeln, Texte oder Katalogeinträge nach klarer Vorlage ändern | Günstiges, schnelles Modell mit niedrigem Denkaufwand |
| Abgegrenzte Implementierung, gezielter Test oder reproduzierbarer Fehler | Für Programmierung geeignetes Alltagsmodell mit mittlerem Denkaufwand |
| Visueller Vergleich oder Bedienprüfung | Modell mit Bildverständnis und den nötigen Bedienwerkzeugen, Aufwand nach Fehlerrisiko |
| Architektur, Migration, Berechtigungen, konkurrierende Session-Zugriffe oder komplexe Fehleranalyse | Leistungsstarkes Modell mit hohem Denkaufwand |

Modell und Denkstufe beim Start explizit setzen, soweit die Laufzeit dies unterstützt. Für einen unabhängigen Auftrag einen frischen Kontext mit Ziel, relevanten Pfaden, Schreibgrenzen und prüfbarem Ergebnis verwenden. Bei vollständiger Kontextübernahme oder fehlender Wahlmöglichkeit die vorgegebenen Einstellungen erben. Die Wahl und ihren Grund im Arbeitsnachweis knapp festhalten.

Ergebnis am vereinbarten Kriterium prüfen. Bei unklarer Anforderung zuerst den Auftrag klären. Bei belegter fachlicher Überforderung mit dem bisherigen Befund an ein stärkeres Modell übergeben. Keine parallelen Doppelversuche.

## Codex in der lokalen PR-Retro

```sh
npm run pr:sitzungen -- <branch> --codex --no-gh
npm run --silent pr:sitzungen -- <nummer> --codex --json
```

Ohne `--codex` bleibt die Claude-Auswertung unverändert. Mit der Option funktioniert der Lauf auch ohne lokalen Claude-Ordner. `--no-gh` vermeidet GitHub-Abfragen. Eine Nummer braucht dann einen lokalen PR-Datensatz. Für weitere Branches `--also <branch>` wiederholen. Mit `--since <ISO-Zeit>` nur Zählerdifferenzen ab diesem Zeitpunkt aufnehmen.

Der zusätzliche JSON-Abschnitt `codex` enthält nur Summen. Der übrige Claude-Bericht kann Sitzungskennungen und Pfade enthalten. Nur aggregierte Zahlen in eine Retro übernehmen. Keine Rohprotokolle, vollständigen JSON-Berichte oder Kontodaten einchecken.

- Der Leser durchsucht lokal `sessions` und `archived_sessions` unter `CODEX_HOME` oder standardmäßig `~/.codex`. Fehlende Ordner ergeben keine Messwerte. Gleiche Sitzungs-IDs zählen einmal mit der zeitlich letzten Messung. Der Projektabgleich verwendet die Git-Remote, ersatzweise den Hauptordner und bekannte PR-Worktrees. Identische Remotes können mehrere Klone einschließen.
- `branch` schätzt die Zuordnung über Startbranch, Teilbranches und Elternkette. Spätere Branchwechsel lassen sich daraus nicht beweisen. `unclear` umfasst ungeklärte Projektanteile etwa bei fehlenden Eltern oder widersprüchlichen Branches. Diese Zahlen können bei mehreren PRs wiederkehren. Nie einer PR zuschlagen oder über PRs summieren.
- `uncached` ist Eingabe abzüglich Cache, `cached` die bereits enthaltene Cache-Menge und `output` die Ausgabe einschließlich Reasoning. Zähler vor Sitzungsbeginn entfallen. `resets` markiert neu begonnene Zählungen, `gaps` fehlende oder beschädigte Messwerte und `modelChanges` beobachtete Modellwechsel. `duplicates` und `unreadable` beziehen sich auf die Suche. Bei Lücken oder Wechseln keine einheitlichen Kosten unterstellen.
- Je Profil und abgenommenem Ergebnis vergleichen. Nacharbeit und Fehlversuche einbeziehen. Durchlaufzeit, CI-Wartezeit, Rückläufer und fehlende Nachweise danebenstellen. Bei mehreren Tickets pro PR keine fiktiven Einzelkosten ableiten. Tokenmengen der Anbieter getrennt lassen. Nur mit nachgewiesenem Tarif in Credits umrechnen.
