# M15 · Umsetzungslauf

17.12.2026 · Freigabe durch den Nutzer: das ganze Feature M15 aus PR #100 mit `implement-feature` umsetzen. Grundlage sind [Plan](m15-plan.md), [Entscheidungen](m15-entscheidungen.md) und [Clickdummy](../prototype/m15/README.md).

- **Branch:** `feature/m15-arbeitsstaende` in `.claude/worktrees/m15-arbeitsstaende`, aus PR #100 (Stand 75ff93c93) mit `main` (3653c7f8c) zusammengeführt. Startcommit für die Gesamtprüfung: siehe erster Commit nach diesem Dokument. Der Nutzer führt den Branch selbst zusammen.
- **Speicher:** `node:sqlite` aus Electron nach [47](../research/m15/47-speicher.md), keine neue Abhängigkeit.
- **Review 60:** unabhängiger Prüfer mit vorab festgehaltenen Sollfällen, festem Commit, `npm run check` und gezielten E2E. Sperrende Befunde werden behoben und neu geprüft. Erst ein positiver Prüfentscheid öffnet Welle 9. Bleibt er negativ, hält der Lauf an.
- **Zurückgestellt:** 76 und 77 brauchen den Prüffluss aus PR #68 (offen). Damit warten 39 und 73.
- **Dächer 37 und 38:** keine eigene Umsetzung. Am Ende anhand der Nachweise abhaken und reale Anbieternachweise als offen benennen.

## Wellen

| Welle | Tickets | Braucht |
| --- | --- | --- |
| 1 | 49, 52 | Welle 0 (erledigt) |
| 2 | 50 | 49 |
| 3 | 51 | 50 |
| 4 | 53 | 51 |
| 5 | 54, 55, 74 | 53 |
| 6 | 56, 57 | 55, 54 |
| 7 | 75 | 57, 74 |
| 8 | 58, danach 59 | 75, 58 |
| Prüfung | 60 | 52, 56, 59 |
| 9 | 61, 63 | 60 |
| 10 | 62, 65, danach 64 | 61, 63, 61 + 63 |
| 11 | 66, 67, 70, 72 | 64, 64, 62 + 64 + 65, 62 + 64 |
| 12 | 68, 69, 71 | 67, 66, 70 |
| Abschluss | 37, 38 | 65, 37 + 71 |

## Stand

Der Fortschritt steht in den Tickets (`stage`, `## Comments`) und in den Commits `native-agent-sessions/<NN>: …`.

18.12.2026 · Nutzerentscheid: Nach grüner Gesamtprüfung (`npm run check`, `quality:change`, E2E) `feature/m15-arbeitsstaende` in den Branch von PR #100 bringen, `main` mergen (kein Rebase, kein Force-Push), pushen, Draft aufheben und CI grün bekommen. Nach `main` merged nur der Nutzer.

18.12.2026 · Präzisierung des Nutzers: Den Draft erst aufheben, wenn das ganze Inkrement umgesetzt ist, also auch 76, 77, 39 und 73, die am Prüffluss aus PR #68 hängen. Reviewt wird das Inkrement als Ganzes.

18.12.2026 · PR #68 ist in `main` (6b987b634) und per Merge im Feature-Branch (bcfa18f2b). Damit sind 76, 77, 39 und 73 wieder im Lauf: 76 nach 60 (Welle 9), 77 nach 62 und 76, 39 als Dach nach 68, 69, 72 und 77, 73 als unabhängige Gesamtprüfung zuletzt. `check:fast` auf dem Branch vor dem Merge: grün (14.986 Tests).

18.12.2026 · Nutzerentscheid: Kein Zwischenreview. Review 60 entfällt als Sperre vor Welle 3 und wird mit der Gesamtprüfung am Ende zusammen ausgeführt, über das ganze Ergebnis (60 und 73 gemeinsam, Sollfälle aus `m15-pruefung-60-sollfaelle.md` gelten weiter). Nachbesserungen sammeln und am Gesamtstand iterieren statt je Ticket.

## Sammelliste für die Gesamtprüfung

- 52: ältere Fassungen lesen die neue Messung als beschädigt.
- 55: Rückgängig nur für die letzte Ablehnung; Kombinationsentwurf nur im Speicher.
- 58: Vorschlagsreihenfolge nach Ticket/Feature ohne Aufrufer; neuer Worktree mit Kontext fehlt; E2E Route 03 fehlt (kein Fake-Nativanbieter im E2E); Fokus/Entwürfe beim Wechsel Git/Terminal/Studio unbewiesen.
- 61: Agentenbeiträge senden kein Ereignis (66/69 müssen `suggestionsChanged`/`changed` senden); Aufgabe abhaken: Zugang direkt, Entfernen aus offenen Aufgaben nur Vorschlag – Produktverhalten prüfen; Zeilen in `suggestions`/`contributions` beim endgültigen Löschen (72); Store erlaubt Ablehnen im pausierten Stand, Oberfläche sperrt alles; Clickdummy zeigt eine Liste „Offene Änderungen“, gebaut ist ein Abschnitt „Vorschläge“.
- 63: Gesprächsausschnitte als Quelle nicht modelliert (nur Abschnitte).
- 75: aktuelle Arbeitskopie nicht über Neustart; Worktree-Zeilen ohne Anzahl.
- Allgemein: Timeouts in EnvironmentView-Tests unter Last (teils auch auf der Basis) – in `npm run check` klären.
- 62: CI ohne Quelle; Verdichtung ohne eigenes NativeEvent.
- 64: Reiter „Ableitungen“ ohne Clickdummy-Vorlage; keine eigenen Ereignisse.
- 65: Größe gesendeter Fassungen unbekannt (bei Reservierung speichern?); Ereignis nach `settleSources` fehlt; Clickdummy zeigt Schätzung.
- 59: Einstieg „Arbeitsstand aus Chat“ im Session-Menü statt am Eingabefeld (Clickdummy).
- 66: kein Adapter qualifiziert (Werkzeuge `unsupported`, Textweg); Werkzeuglesen ohne Quellverwendung; vorläufige Zielfreigabe des Textwegs schreibbar.
- 77: Backlog-Verhalten aus #68 geändert (Serie nach Pause, „Serie schließen“) – Regression gegen #68 prüfen; Kontowechsel nicht modelliert; Prüfchat-Threads nicht je Projekt; „Prüfung fortsetzen“ auch ohne Verknüpfung des Kopftickets.
- 66: Grenzverstoß `main/work-contexts/agent-tools.ts` → `main/page/publish.ts` (fallow boundaries).
- 72: zurückgespielte Datenbankkopie bringt Gelöschtes zurück (dokumentiert, nicht gesichert); Knopf neben Lebenszyklus statt hinter dem Zustandswort (Clickdummy).
- 70: gelöschter Arbeitsstand lässt den Übergabe-Chip ohne Hinweis verschwinden (kein `deleted_refs`-Eintrag) – mit 72 abstimmen.
- 68: Löschen leert Austausch-/Abgleich-Stores im Renderer nicht; Komplexität `compute` in exchange-import.ts ungeprüft.
- 69: nur Claude-Terminals; paketierte Builds ohne MCP-Zugang (runAsNode-Fuse aus).
- 71: unklares Ergebnis sperrt bis zum nächsten normal beendeten Lauf; Doppelerkennung heuristisch; „nachher“-Wert aus späterem Lauf.
- oxlint-Befund in `tests/unit/main/work-contexts/exchange-import.test.ts` (aus 68).

## Gesamtprüfung und Nacharbeit (18.12.2026)

**Prüfungen.** Beide Prüfungen liefen unabhängig, ohne Umsetzer: [Sollfälle 60](m15-pruefung-60-sollfaelle.md) und [Sollfälle 73](m15-pruefung-73-sollfaelle.md) vor Codelektüre (Stand 438737fe3), danach das [Ergebnis S-01–S-80](m15-pruefung-ergebnis.md) bei a6367e17d, nur gelesen (32 erfüllt, 42 teilweise, 2 nicht erfüllt, 4 nur E/L/A/P). Dazu lief ein Spec-Review über alle Kriterien 49–59, 61–72 und 74–77 (718bbb74e..438737fe3) in fünf Teilen: 117 Kriterien, 69 erfüllt, 47 teilweise, 1 nicht erfüllt (58.7), kein P0, 18 P1. Den Bericht des Spec-Reviews hat der Orchestrator im Arbeitsordner der Session abgelegt, nicht im Repository.

**Nacharbeit in sechs Runden** (Buchstaben nach den Fix-Branches, A bis D liefen nebeneinander)

- A, 1266df31d, Standards: Prüfungen statt Casts in Zuordnungen, Reviews, Aufgaben, Vorlagen, Austauschformat und MCP-Server; ein Leser für Git-Referenzen; Dateien wieder unter 400 Zeilen.
- B, 7edf7e853, Versand und Zugriff: Abrechnung über `settledAs` und in `finally`, offene Verwendungen beim Öffnen abgerechnet (S-11/S-16/S-17); genau ein Schreibziel je Session auch über MCP (S-21); Werkzeug lädt die bestätigte Fassung (S-33/S-80); Abschnittsrechte vor der Übergabe (S-12); Sperre ohne Profilwechsel; Abrechnungen an alle Fenster; Textweg „Als Text kopieren“; „Quelle gelöscht“ an Übergaben; Serie läuft nach Fortsetzen der Führung weiter.
- C, 9b19bf99f, Bestand: Dateifassung eines abgewählten Abschnitts bleibt erhalten (68.2); Export und Import je Datei nacheinander (S-69); gelöschter Stand verschwindet aus der Worktree-Ansicht; Zurück und Vor erreichen archivierte Stände; beschädigte Zeile als „Beschädigt“ (S-03); Entwürfe konfliktsicher je Fenster; Merkdatei der Rücksicherung (S-61, ADR 0028).
- D, 4d4f7c3ab, Oberfläche und Messung: Schätzung ohne Prozent, Messung mit Zeitpunkt (S-47/S-49); Kurzansicht im abgeschlossenen Stand gesperrt (D42); Arbeitsstand-Zugang nur, wenn der MCP-Prozess startet; „Nur lesen“ an jeder Quelle (S-32); „Schreibzugriff ruht“ (S-56/S-63); „Privat“ im Vergleich und „Zugriff widerrufen“ (S-37); Rangfolge nach Ticket und Feature des Hauptbereichs (D10); Suchtreffer fokussiert die Worktree-Zeile (S-05); Prüfstand nach Kontowechsel veraltet (77.3/S-79); „Keine automatische Wiederholung“ als Wort (S-53).
- E, ebbf10905: fallow-Befunde bereinigt (Komplexität, Duplikate, ungenutzte Exporte), Komponenten und Stores geteilt, ohne Verhaltensänderung bis auf den erhaltenen Aufgabenentwurf.
- F, 3f24f64d6: Oberfläche nach dem Clickdummy (Editor, Liste, Anlegen-Dialog, Kurzansicht, Freigaben, Worktree-Ansicht).

**Entscheidungen des Orchestrators**

- Die vorläufige Freigabe einer Fortsetzung ist nur lesend (`source`). Erst „Mit Kontext senden“ macht den Stand zum Schreibziel (D12).
- Ein Speicherfehler (`storage`, `unsupported-version`) gilt als ungewiss, nicht als abgelehnt, auch wenn er vor `provider.start` auftritt (`settledAs` unterscheidet den Zeitpunkt nicht). Der Anhang ist dann verbraucht, obwohl nichts hinausging; der Nutzer hängt ihn neu an. Nichts wird ungeprüft erneut angehängt (D22).
- Eine Rücksicherung wendet Löschungen und Widerrufe erneut an, statt den Bestand abzuweisen (ADR 0028). Einen Hinweis in der Oberfläche gibt es dazu nicht.
- Der Knopf „Endgültig löschen …“ aus 72 steht wie im Clickdummy im Menü am Zustandswort.
- Der Hinweissatz `readable` im Markdown-Reiter ist entfallen, weil die Oberfläche keine Erklärtexte zeigt. Der Nutzer hat das am 18.12.2026 bestätigt; D29 und S-40 sind angepasst.

**Flakes unter Last.** Diese Tests scheiterten nur unter Last und liefen einzeln grün: die Lint-Regeltests (Kaltstart von ESLint), `kit.test`, die E2E-Fälle `protokoll-und-diagnose`, `nach-einem-absturz` und `session-umbenennen`.

**Ticketstand.** Nach der Regel in `docs/agents/issue-tracker.md` stehen nur die vollständig abgehakten Tickets 49, 55, 56, 57, 68, 69 und 70 in `verify`; die übrigen bleiben in `build` mit den offenen Kriterien im Kommentar. Die Dächer 37, 38 und 39 sind nur aus den Kindern abgehakt und behalten ihre Spalte. Endprüfung bei 3f24f64d6 (Rechner durchgehend ausgelastet): `quality:change` grün. `npm run check`: 42 von 17.124 Tests scheiterten; einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern (Branch ändert weder ESLint-Konfiguration noch `tests/lint`). E2E: 13 Fake- und 9 Real-Fälle scheiterten; einzeln wiederholt alle grün bis auf `worktree-im-blick`, das den alten Rückweg „Alle Sessions“ erwartete und angepasst ist (3cf894f3f). Maßgeblich ist der CI-Lauf.

**Offen für den Nutzer**

- **Spec-Klärung:** am 19.12.2026 entschieden, siehe N1–N5 in [m15-entscheidungen.md](m15-entscheidungen.md#nachentscheidungen-nach-der-gesamtprüfung); Umsetzung in Nacharbeit G und H.
- **Code:**
  - 62.1: CI, Sessionbindung und Aufgabenabschluss ohne Quelle; Merge nur aus `gh pr merge`
  - S-28/S-75: rechte Ansicht je Projekt
  - S-30: „Früher zugeordnet · Ohne Kontext“
  - S-41: Importangebot beim Fokussieren
  - S-53: manuelle Entscheidung nach unklarem Ausgang
  - S-60: Platzbedarf und Test mit alten Zeitstempeln
  - Hinweis nach Rücksicherung in der Oberfläche
  - 51.2/54.4: Dauerrechte nicht erteilbar
  - 67.2: Zugangsdaten und Pfade im Eintragstext
  - 72.2: Vorschau von Export und Abgleich nach dem Löschen im Renderer leeren
- **Nachweis:**
  - 58.7: Fokus und Entwürfe beim Wechsel zu Git, Terminal und Studio, nur E2E
  - E2E-Teile von 50.4, 58.1, 58.3, 58.8, 74.4, 74.5, 75.3–75.7, 76.4, 76.5, 76.D53, 77.1, 77.4, 77.5 und 77.D53
  - die zwölf Anbieterfälle (S-35, S-47, S-51–S-55, S-64, S-65, S-67, S-71, S-80) mit echtem Codex und Claude Code
  - macOS und Linux (S-74)
  - Ausgangsmessung für 10 und 100 Wechsel (S-73)
  - eine unabhängige Nachprüfung der Nacharbeit (60.4)

## Nacharbeit G und H (19.12.2026)

Nach den Nachentscheidungen N1 bis N5 liefen zwei Runden. Stand nach dem Merge von `origin/main`: f01a09bbf. Typprüfung, ESLint und die betroffenen Unit-Tests sind grün; einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

**G, Hauptprozess** (c65698803, 97748ffb4, 1d7fa0e3e, 36e575507, 4d7dec115, 08848d355, fa6a60dc1, 9ed54721c, a5db80db3, 7d9debc6a; Merge 0d95c5e0b)

- ESLint `max-lines`: `compose.ts`, `routes/all.ts`, `native-conversation.ts` und `native-sessions.ts` ohne Verhaltensänderung geteilt.
- N5: Ein Speicherfehler vor dem Start beim Anbieter gilt als abgelehnt, der Anhang bleibt; danach gilt er als ungewiss.
- N2 (64.2, S-38): Eine redigierte Fassung mit unklarer Herkunft zeigt „Gesperrt bis geprüft“, erst „Herkunft bestätigen“ gibt sie frei.
- S-53 (71): Nach einem Verdichtungsauftrag keine automatische Freigabe; der Nutzer wählt „Erneut anfordern“ oder „Als erledigt markieren“.
- 62.1: nur Tests. Merge-Fakten entstehen nur aus einem einzelnen `gh pr merge`.
- 51.2 und 54.4: Dauerrecht zum Lesen erteilbar und widerrufbar, nur für Agent und Konto einer im Fenster gebundenen Session.
- 67.2: Einträge mit Zugangsdaten oder internem Pfad bleiben vor dem Export draußen; Titel werden nicht geprüft.

**H, Oberfläche** (4177482d9, bab4861f4, 96ab3018c, c7056a407, 5b6b31e93, 5429559da, c59bfe9ca; Merge d077b3d41, 790c42b7d)

- Composer: Beschriftungen in ein Composable ausgelagert, unter der Zeilengrenze.
- 72.2: Das Löschen leert die Vorschauen von Export und Abgleich, auch aus einem anderen Fenster.
- N4 (65.2, S-48): „Übermittelt“, „Belegt“ und „Abgerechnet“ als drei benannte Werte, „Unbekannt“ bei fehlendem Wert, kein Hinweissatz.
- S-30 (58.9): „Schreibziel wechseln“ in der Session; die Kette A, B, Entfernen zeigt „Hier gestartet“ und „Früher zugeordnet“.
- S-41 (68): leise Prüfung beim Fokus und beim Öffnen des Markdown-Reiters, Angebot „Änderungen übernehmen“.
- S-60 und S-61 (72): „Speicher“ mit Größe, Test mit alten Zeitstempeln, Hinweis „Nach Rücksicherung erneut angewendet …“.

**Häkchen und Spalten.** Neu abgehakt: 64.2, 65.2, 72.1, 72.2, 58.9 und im Dach 37.01. Nur 64 ist damit vollständig abgehakt und geht in die Prüfspalte (`verify`). Alle anderen bleiben in `build`.

**Weiter offen**

- Code: 62.1 (CI, Sessionbindung und Aufgabenabschluss ohne Quelle); 51.2 und 54.4 (der gewählte Agent ist nicht nachgewiesen, Agent gleich `providerId`, Forschung 46); 67.2 (Titel werden nicht geprüft); 71.2 (heuristische Doppelerkennung, kein echter Anbieterbeleg); 65.3 (kein Test für die Verdichtung); 72.3; 58.1, 58.3, 58.7, 58.8.
- Teilweise gebaut: S-41, das Angebot gibt es nur bei eingehängtem Markdown-Reiter (Dachkriterium 39.44 bleibt offen). S-60, der Ort für „Speicher“ steht nicht im Clickdummy. Die Zahlen nach einer Rücksicherung sind nach einem Neustart der App weg.
- Produktentscheidung: S-28 und S-75, die rechte Ansicht je Projekt. Ein Fenster zeigt ein Projekt, der Ordnerwechsel öffnet ein zweites Fenster; die Ansicht über das Schließen und Öffnen zu halten, braucht gespeicherten Zustand. Nicht gebaut.
- Weiter wie bisher: die E2E-Teile, die zwölf Anbieterfälle mit echtem Codex und Claude Code, macOS und Linux, die Messung für 10 und 100 Wechsel und die unabhängige Nachprüfung (60.4).

## Nacharbeit CI und zweiter Merge von main (19.12.2026)

- af8470263: zwei Template-Befunde von fallow behoben (`NativeContextTransmittedItem.vue`, `NativeWorkRetarget.vue` ausgelagert).
- 8bb628861: Ein Ladeabbruch beim Schließen des Fensters gilt nicht mehr als Fehler (`window-load.ts`). Grund für das Rot der Eigenschaft `mcp-endpunkt-endet-mit-der-app` in E2E Linux 1/3.
- 165195220: `app.quit()` läuft erst nach `will-quit` (`quit-flow.ts`). Beide Mängel bestehen auch in main.
- f65351cbd: Merge von `origin/main` (873ceb6f0, mit #121, #124, #161). Main hat `SettingsGeneral.vue` und `NativeActions.vue` entfernt. Die Kontexthinweise (D41) stehen jetzt in `SettingsContextHints.vue` im Abschnitt Allgemein. „Arbeitsstand aus Chat“ (59) ist ein Eintrag im ⋯-Menü der Session (`pane-native-excerpts`). Die Composer-Teile von M15 liegen in `NativeComposerWork.vue`.
- Weiter offen: Unter Windows endet die App mit laufender Session lokal teils erst nach dem harten Beenden (Eigenschaft unter Last 1 von 4 grün). Die Nummern 55 und 56 gibt es im Bereich doppelt (main und M15).
- 19.12.2026 · Nutzerentscheid zu 51.2 und 54.4: Als bestätigter Agent gilt der Hauptagent des Anbieters mit seinem Konto (native Sessions starten versiegelt, ohne wählbares Profil). 51.2 und 54.4 abgehakt, 54 geht in die Prüfspalte.
- 19.12.2026 · S-28/S-75 gebaut (Merge 043d0710b), 62.1-Quellen gebaut (Merge 8a242e310); Nutzerentscheid: Aufgabenabschluss bleibt das Laufende.
