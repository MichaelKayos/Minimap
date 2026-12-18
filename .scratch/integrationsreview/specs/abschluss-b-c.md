# Wellen B und C · Letzte Korrekturen zur Abnahme

14. Dezember 2026 · [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) · [Vorheriger Stand](welle-c-pruefung.md) · [Änderungen](https://github.com/MichaelKayos/Minimap/compare/0e53c159d...3986c4403)

## Entscheidung

Der Nutzer hat IR-08, IR-15 und IR-16 nach Prüfung von `0e53c159d` geschlossen. IR-07 und IR-09 bleiben geschlossen. [R-02](welle-c-r02.md), [R-03](welle-c-r03.md) und die Aufteilung der Windows-Prüfungen sind abgenommen. IR-06 einschließlich des ergänzenden Prozessnachweises zu [R-01](welle-c-r01.md) sowie IR-10 bleiben zur gemeinsamen Abnahme offen. Die [unabhängige Prüfung](stabilisierung-review.md) ist eine eigene Sitzung nach der Abnahme. M15–M17 bleiben angehalten.

## IR-06 · Neustart im selben App-Profil

Vor der Korrektur erhielt ein zweiter Thread im neu aufgebauten Register eine Schreibreservierung, obwohl der vorherige Prozess im selben Ordner noch lief. Die alte Thread-Kennung allein konnte diesen Fall nicht erkennen.

Die App hält vor einer potenziell schreibenden nativen Eingabe einen Beleg im eigenen Profil unter `checkout-writers`. Der Ordnername ist der Hash der physischen Verzeichnisidentität. Der leere Eintrag enthält im Dateinamen PID, einen gemeinsamen Hash von Anbieter, Konto und Thread sowie eine Zufallskennung. Keine Eingabe, Zugangsdaten oder lesbaren Arbeitsordner werden dort abgelegt. Das Profil ist über Minimaps Einzelinstanzregel einer laufenden App zugeordnet.

- Codex benötigt den Beleg vor `turn/start` für potenziell schreibende Profile. Ein bestätigter Abschluss entfernt ihn. Bei ungeklärtem Kanalende zählt der nachgewiesene Prozessausgang.
- Bei Claude im Freigabeprofil wartet die erste Eingabe, bis der Hauptprozess den Beleg für die tatsächliche Kind-PID erstellt hat. Unter Windows meldet der Worker die PID vor der ersten Eingabe und das Prozessende separat. Ein Workerfehler allein genügt nicht.
- Ein neues Register prüft vorherige Belege vor dem Schreiben und beim Entfernen einer Arbeitskopie. Der Nachweis eines laufenden oder ungeklärten Vorgängers ist nicht überstimmbar. Ein fehlender Prozess (`ESRCH`) erlaubt die Bereinigung. Lesezugriffe und andere Arbeitskopien bleiben möglich. In der laufenden App gelten für ihre eigenen Aufträge unverändert die vorhandenen Regeln zur ausdrücklichen Zustimmung.

**Gegenprobe** · `tests/unit/main/app/checkout-restart.test.ts` verwendet einen echten lokalen Node-Kindprozess, einen simulierten Codex-Transport und zwei getrennte Register auf demselben temporären Profil. Vor dem Ende sind ein anderer Thread, ein direkter Start im Unterordner und eine automatische Vergabe gesperrt. Die andere Kopie ist verfügbar. Nach dem Ende gelingt genau eine Vergabe. Zweiter Fall mit unabhängigen Belegen, wiederholter Freigabe und unbekanntem Markerformat. Ergänzende Tests prüfen Worktree-Entfernung, Codex-Abschluss und Claude-Eingabe einschließlich des Windows-Nachrichtenkanals.

**Grenzen** · Der Test simuliert den Verlust des ersten Registers. Es wurde keine produktive App absichtlich zum Absturz gebracht. Der Nachweis gilt für die erfassten nativen Anbieterprozesse im selben Profil. Er kontrolliert keine fremden Editoren, andere Profile oder beliebige abgespaltene Kindprozesse. Eine wiederverwendete PID, fehlende Leserechte oder ein unlesbarer Beleg können die Freigabe verzögern. Für ältere Prozesse ohne Beleg lässt sich rückwirkend keine PID ermitteln.

## IR-06 · Start und Ablehnung

Die CLI- und Sessiongrenzen geben für Start und Fortsetzen ein typisiertes Ergebnis zurück. Der Systemadapter unterscheidet den belegten Fehler vor dem Start von einem möglichen Verlust der Antwort nach dem Start. `not-started` gibt die Belegung frei, ohne den Auftrag erneut zu verschicken. Eine normale Ablehnung gibt ebenfalls frei. Ein verlorener Kanal, ein nicht belegtes Prozessende oder eine erfolgreiche Ausgabe ohne verwertbare ID bleiben gesperrt. Ohne kurze ID endet die vorsorgliche In-Memory-Belegung erst mit der App. Solche CLI-Starts lassen sich nicht anhand eines erfundenen Prozessbelegs nach einem Neustart rekonstruieren.

Die neuen Gegenproben umfassen ein fehlendes Programm, einen abgewiesenen Spawn, einen fehlenden Shell-Start, einen Zeitablauf, Verlust des PTY-Helfers, normale Ablehnung und unlesbare Bestätigung. Sie prüfen sowohl das Ergebnis als auch Freigabe, Anzahl der Aufrufe und ausbleibende automatische Wiederholung.

## IR-10 · Alternative Arbeitskopie

[Windows](https://github.com/MichaelKayos/Minimap/actions/runs/49251477928/job/151522370166) und [macOS](https://github.com/MichaelKayos/Minimap/actions/runs/49251477928/job/151522369480) · je zehn frische Profile mit jeweils sechs bestandenen Fällen auf `92dd6ed3775dab195cec83cdccce0b887d04e5c2`. Die [einmalige Messreihe](https://github.com/MichaelKayos/Minimap/blob/92dd6ed37/.github/workflows/ir10-check.yml) bricht beim ersten Fehlschlag ab. Sie ist nach Abschluss aus der laufenden CI entfernt. Alle sechs Fälle bleiben Teil der regulären Electron-Prüfung.

| Fall | Geprüfte Wirkung |
|---|---|
| Ursprüngliches Paar | Kopie, Ticketstand, Kachel und Herkunftswort bleiben geprüft. |
| Gleiche und frische ID im bisherigen Ordner | Kein Start neben dem Vorgänger. Nach belegter Freigabe genau eine neue Session. |
| Frische ID im anderen Ordner | Echter Start der Ersatz-CLI im zweiten Worktree, ursprüngliche Session weiter aktiv, erstes Ticket unverändert. |
| Gleiche ID im anderen Ordner | Die bestehende Verknüpfung sperrt bei lebendem und unbekanntem Vorgänger. Erst nach Ende und ausdrücklicher Auflösung der Verknüpfung startet die Ersatz-CLI mit derselben ID im zweiten Worktree. |

Die CLI vergibt ihre Kennung erst beim Start. Vor dem Aufruf ist die bekannte Ticketverknüpfung das prüfbare Identitätsmerkmal. Auch bei einer fehlgeschlagenen Freigabeprüfung stellt `finally` die Ersatzdaten wieder her.

## Gemeinsamer Prüfstand

Basis `0e53c159d7af72f075defc98b1342ae416d4f31a`, Hauptzweig `abb81a62a7d3563d9e97d9415859f3e27e331cb3`. Der [Produktstand](https://github.com/MichaelKayos/Minimap/commit/92dd6ed3775dab195cec83cdccce0b887d04e5c2) ist im [abschließenden lokalen Prüfstand](https://github.com/MichaelKayos/Minimap/commit/3986c4403b40fd11054964bc2a44ff298af152d9) unverändert. Hinzu kam der Test für die Worker-Seite. Der einmalige Messworkflow wurde entfernt.

Erster Gesamtlauf von `npm run check` (Exit 1) nach 12.722 bestandenen Tests bei `fallow health`. Ausgabe `src/main/adapters/platform/claude-print-process.ts:261 port.on("message")` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Die erste Änderungsprüfung mit dieser Abdeckung meldete `30.0 ! CRAP (0% tested)`. Der neue Test `windows-print-worker.test.ts` übt den Rückkanal des Workers mit einem echten Kindprozess aus. Danach bestanden `npm run check` und beide Änderungsprüfungen.

| Prüfung | Ergebnis |
|---|---|
| `npm run check` unter Windows x64, sieben Worker | 12.723 bestanden, 40 übersprungen. Typen, Lint, Build, Einstiegsbudget und Qualität bestanden. Keine Funktion über der Schwelle. |
| `npm run quality:change -- --base 0e53c159d` | 64 geprüfte Dateien, kein Befund. |
| Vergleich gegen `abb81a62a` | Bestanden. Hinweise zu CSS sowie drei bereits bestehende Warnungen zur CSS-Testausnahme und zu den beiden Windows-Pixeltests. |
| `npm run test:web -- --workers=2` | 168 Fälle mit Chromium und WebKit bestanden. |
| `npm run build:e2e` und `node tests/e2e/run.mjs --stage=fake` | 238 Fälle bestanden. Ein Linux-spezifischer Fall unter Windows übersprungen. |

Die [GitHub-Prüfungen](https://github.com/MichaelKayos/Minimap/pull/34/checks) gehören zum jeweils ausgewiesenen PR-Kopf. Diese Umsetzung ersetzt weder die gemeinsame Abnahme der zwei offenen Tickets noch das unabhängige Freigabeurteil.
