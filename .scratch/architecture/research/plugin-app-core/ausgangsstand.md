# Ausgangsstand für die Korrekturen

## Ausführender Stand in #292

**Abgleich mit #301.** Die Arbeitsfassung 62b0ab66d in #302 verbindet das Ereignissystem von #292 mit dem Hauptzweig einschließlich #301. Die positive Probe verwendet nun die belegte Umgebung des Laufs. Eine zusätzliche Gegenprobe verwendet dieselbe Laufkennung in einem anderen Projekt. Bei Erweiterungen prüft die Probe einen Widerspruch zwischen der Herkunft des Hosts und dem Feld im Nutzinhalt. Alle zehn Prüfungen bestanden mit diesem Stand. Die technische Zuordnung ersetzt keine Abnahme von Ticket 13.

Am 21.12.2026 auf `9b7da3afc` im Zweig `codex/studio-ecs-projektkarte` geprüft. Alle acht Ticketdateien und alle acht zugehörigen Quellpfade der Tabelle unten sind auch hier vorhanden. Die acht Kennungen bleiben gültig. Die Persistenzarbeiten aus #300 belegen jetzt 145–166. Git ist im Plugin-Katalog fest eingetragen. Die Workflow-Auslöser verwenden den lokalen Ereignisstrom, Eingriffe laufen über `createGates`. Der gemeinsame Verteiler für Ordner besteht die elf Fälle in `tests/unit/main/environment/watch-hub.test.ts` einschließlich mehrerer Verbraucher.

Mit `node .scratch/architecture/research/plugin-app-core/pruefen.cjs --events-only --candidate=$(git rev-parse 9b7da3afc)` lassen sich die Ereignisfälle ohne den Host aus #289 prüfen. Die beiden Kontrollfälle bestanden. A1 verlor die Meldung während des Nachlesens. A2 blieb bei einem Anmeldeversuch. A3 verlor während des Neustarts die Pflichtprüfung. A4 akzeptierte ein fremdes Projektereignis. A5 wies das freie Feld `run` ab. A6 lieferte einen fremden Journaltreffer. A7 las nur die erste Seite.

Die Umsetzung der sieben Folgeaufträge ist für diesen Stand ausdrücklich bestätigt. Die persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen. Der frühere Vergleich mit #289 folgt zur Einordnung.

**Nachprüfung in #292.** Auf 6ba026e2a bestanden die sieben Ereignisproben und die zwei Kontrollfälle. Die zusätzliche Überprüfung erfasste drei weitere Fälle. Der Host hält Live-Meldungen schon vor dem ersten Cursor zurück. Parallele Wartefragen werden nach einem neuen Prüfpunkt weiter abgeglichen. Die Live- und Journalansicht von Erweiterungsereignissen prüft die aktuelle Umgebung des Fensters. Bei mehreren möglichen Absenderinstanzen ohne eindeutige Herkunft bleibt die Veröffentlichung gesperrt. Die getrennte Hostintegration aus #289 steht weiter aus.

21. Dezember 2026 · Vorprüfung zu [Prozesse und Zusammenbau 13](../../../prozesse-und-zusammenbau/issues/13-ereignisstand.md) · [Prüffälle](README.md) · [Reihenfolge](../../specs/plugin-app-core.md)

Der geprüfte gemeinsame Stand ist [abe4cc3e0](https://github.com/MichaelKayos/Minimap/commit/abe4cc3e0d970d1e82162d9893272d9bcc3d8efd) auf `erweiterungen/architektur-nachschaerfen` (#289). Seine Vorfahren enthalten sowohl [dc3faa709](https://github.com/MichaelKayos/Minimap/commit/dc3faa70971070cec94e2cabf703efa16d133f54) aus #288 als auch [1d784d2ec](https://github.com/MichaelKayos/Minimap/commit/1d784d2ecd18f7654c0748d70cfdf367f115c303) aus main. Das zuvor nur simulierte Zusammenführen ist auf diesem Branch erfolgt. Der gemeinsame Stand ist keine fachliche Abnahme. Für Folgeaufträge vom jeweils geprüften Nachfolger dieses Branches abzweigen und vorab die Gegenprobe wiederholen. Keine dieser Änderungen wurde nach main oder in den Studio-Branch übernommen.

## Zuordnung am gemeinsamen Commit

Alle Dateinamen der zweiten Spalte liegen unter `.scratch/architecture/issues/` in abe4cc3e0. Die letzte Spalte gehört zum lokalen, abweichenden Persistenzentwurf. Die Nummer allein genügt nicht zum Freigeben.

| Bezug | Datei im gemeinsamen Stand | Zuständig im gemeinsamen Stand | Andere Belegung im Persistenzentwurf |
| --- | --- | --- | --- |
| architecture/123 | 123-ereignisse-in-defineplugin.md | src/shared/plugins/define.ts | 123-schutz.md |
| architecture/124 | 124-typisierte-ereignis-api-mit-helfern.md | src/shared/contract/events/subscribe.ts | 124-grenze.md |
| architecture/128 | 128-ereignisse-der-workflow-laeufe.md | src/shared/contract/events/workflow.ts | 128-sitzungsvorgaben.md |
| architecture/129 | 129-workflows-starten-auf-ereignisse.md | src/main/workflows/triggers/events.ts | 129-anbieter.md |
| architecture/133 | 133-journey-ereignis-workflow-git.md | tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/ablauf-startet-auf-einen-commit.e2e.mjs | 133-register.md |
| architecture/134 | 134-eine-git-schnittstelle-fuer-alle.md | src/main/ipc/plugins/git/service.ts | 134-worktrees.md |
| architecture/136 | 136-eingriffe-vor-lauf-und-aufgabe.md | src/main/workflows/intercept/gate.ts | 136-ablaeufe.md |
| architecture/137 | 137-ein-dateiwaechter-je-umgebung.md | src/main/environment/watch-hub.ts | 137-autopilot.md |

## Messergebnisse

Am gemeinsamen Stand wird das Host-Manifest mit dem echten Leser erstellt. Der alte Testadapter enthielt nur zwei Felder und konnte die gemeinsame Registrierung nicht durchlaufen. Der Vergleich für ein Ereignis während des Nachlesens läuft beim gemeinsamen Commit einmal.

```powershell
node .scratch/architecture/research/plugin-app-core/pruefen.cjs --candidate=abe4cc3e0d970d1e82162d9893272d9bcc3d8efd
node .scratch/architecture/research/plugin-app-core/importe.cjs abe4cc3e0d970d1e82162d9893272d9bcc3d8efd
```

Zwölf Vergleiche mit zehn Abweichungen. Die beiden Kontrollfälle auf main bestehen. A1 liefert null statt eines Ereignisses, A2 eine statt zwei Anfragen. A3 verliert vorübergehend die Pflichtprüfung. A4 liefert einen fremden Startkandidaten, A5 verwirft ein eigenes Textfeld. A6 akzeptiert beim Nachlesen den fremden Lauf und A7 liest die zweite Seite nicht. B1 liefert 1, 3, 2 statt 1, 2, 3. B2 liefert nach Abmeldung zwei Ereignisse. B3 wählt z.B statt a.B. Die vier Git-Importe aus M3 bestehen weiterhin.

Unter Windows ergaben sechs gezielt ausgeführte Testdateien des gemeinsamen Commits 77 bestandene, acht fehlgeschlagene und zwei plattformbedingt übersprungene Tests. Betroffen war ausschließlich `tests/unit/main/environment/watch-hub.test.ts`. Die weiteren Testdateien prüften die Konformität des Verteilers, Host-Eingriffe, Workflow-Auslöser, Git-Ereignisse und Plugin-Eingriffe. Die E2E-Datei aus 133 wurde hier nur zugeordnet.

**Gegenprobe zum Dateiwächter.** Die Testwurzel aus `join('/', 'env')` hat auf Windows keinen Laufwerksbuchstaben. Der Verteiler normalisiert die Wurzel mit `resolve`. Im unveränderten Test öffnet der Fake sechs statt eines Wächters. In einer temporären Kopie mit beiden Testwurzeln aus `resolve` bestanden alle elf Fälle, einschließlich Explorer und Board auf einem gemeinsamen Wächter. Die Kopie wurde entfernt. Vor der Abnahme die Testdaten am zuständigen Branch korrigieren und den unveränderten Gesamtlauf erneut prüfen. Daraus allein folgt keine Freigabe des Produktverhaltens.

## Nachprüfung auf dem neueren Ereigniszweig

Auf [9de4b1976 aus #288](https://github.com/MichaelKayos/Minimap/commit/9de4b19762c62ae4494e8bcbd22af1937894dc31) liegt inzwischen die Korrektur des Pfadvergleichs aus [65967904f](https://github.com/MichaelKayos/Minimap/commit/65967904f). Sie berücksichtigt die Auflösung und unter Windows die Groß- und Kleinschreibung. Der eigene Test mit ausgetauschten Wurzeln ist auf diesem Stand entbehrlich.

Die sechs ursprünglichen Testdateien und die neuen Regeln in `tests/unit/main/environment/watch-hub-rules.test.ts` liefen in einem separaten, sauberen Windows-Checkout mit einem Worker. 91 Tests bestanden, zwei plattformabhängige Umbenennungsfälle entfielen. Alle elf Fälle in `watch-hub.test.ts` bestanden unverändert. Im separaten Vergleich der sieben A-Fälle mit diesem Stand bestehen A1–A7 als Abweichungen fort.

Der geprüfte gemeinsame Stand abe4cc3e0 aus #289 enthält diese spätere Pfadkorrektur noch nicht. Vor der Abnahme dort den korrigierten Stand nachziehen und die Tests wiederholen. Die Prüfung bleibt bei einer Person. Kein fremdes Ticket und keine Freigabe wurde geändert.
