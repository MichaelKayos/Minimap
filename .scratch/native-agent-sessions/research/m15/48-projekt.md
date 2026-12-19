# 48 · Projektidentität und Herkunft von Dateien

**Entscheidung für [48](../../issues/48-projektidentitaet.md).** Ein Projekt erhält eine dauerhafte lokale ID. Die physische Identität des gemeinsamen Git-Verzeichnisses ist ein Zuordnungshinweis. Die konkrete Arbeitskopie bleibt eine eigene Bindung. Weder Remote-URL, Branch, HEAD noch Pfad genügen allein.

## Reproduzierte Fälle

Windows 11 x64, Git 2.48.1.windows.1 und Node 24.20.0. Am vorhandenen Minimap-Hauptcheckout und am aktuellen verknüpften Worktree wurden nur Git-Metadaten gelesen. Alle Schreibversuche erfolgten in einer separaten temporären Testablage mit erfundenem Inhalt. Kein externer Remote wurde kontaktiert.

| Fall | Beobachtung | Regel |
| --- | --- | --- |
| Hauptcheckout und verknüpfter Worktree | Gleiches physisches git-common-dir, unterschiedliche absolute git-dir und Arbeitsordner. | Gemeinsames Projekt bei eindeutigem Befund, eigene ID je Arbeitskopie. |
| Zwei eigenständige Klone einer lokalen Quelle | Identische Remote und HEAD, verschiedene gemeinsame Verzeichnisse mit eigenen Dateisystem-IDs. | Getrennte Projekte. |
| Fork-Modell | Dritter Klon mit abweichender symbolischer Herkunft und gleicher Historie ist eine dritte physische Wurzel. | Getrennt behandeln. Keine Abfrage eines Hosting-Diensts erforderlich. |
| Einfacher Ordner | Die Git-Abfrage meldet kein Repository. | Eigener lokaler Ordnerbezug. Fehlende Berechtigung oder defektes Git separat behandeln, kein automatisches Initialisieren. |
| Umbenennung auf demselben Volume | Das alte Verzeichnis fehlt. Die beobachtete physische ID am neuen Ort bleibt gleich. | Vor Wiederverknüpfung alle Bindungen prüfen. Bei Zweifel manuell entscheiden. |
| Alter Pfad erneut belegt | Ein neuer Klon liegt unter demselben Pfad, hat aber eine andere physische Identität. | Keine Vererbung alter Stände, Ereignisse oder Rechte. |
| Entfernter Worktree | Die isolierten Tests für Ticketzuordnung und Aufräumen behandeln einen fehlenden Ordner. Kein echter Benutzer-Worktree wurde entfernt. | Bezug als nicht verfügbar zeigen. Keine automatische Ersatzkopie wählen, Stand bleibt im Projekt erhalten. |
| Gleiche relative Datei bei gleichem HEAD | Nach lokaler Bearbeitung von demo.txt unterscheiden sich die Inhaltskennungen der beiden Klone trotz gleichem Commit. | Inhalt und Arbeitskopie prüfen. Die Revision des Repositorys allein reicht nicht. |

## Nachstellen

1. Im Hauptcheckout und verknüpften Worktree jeweils `git rev-parse --path-format=absolute --git-common-dir --git-dir --show-toplevel` aufrufen. Das gemeinsame Verzeichnis physisch auflösen. Das Projekt verwendet bereits eine [Abfrage des gemeinsamen Verzeichnisses](../../../../src/main/adapters/git-cli/publish-access.ts). Diese Abfrage allein ist kein Nachweis dauerhafter Identität.
2. In einem leeren Testordner root mit einer Datei demo.txt initialisieren, nur für diesen Test committen, dreimal lokal mit `git clone --no-local` kopieren. Beim dritten Klon origin auf eine inaktive example.invalid-Adresse setzen. Ein viertes Verzeichnis leer lassen. Ohne Fetch die jeweiligen Remotes, HEAD und physisch aufgelösten Wurzeln vergleichen.
3. Nur in Kopie A die Datei ändern und jeweils `git hash-object demo.txt` ohne Schreiboption ausführen. In beiden Kopien HEAD erneut prüfen.
4. Kopie A auf demselben Volume umbenennen und am alten Ort einen frischen Klon anlegen. Für das physische gemeinsame Verzeichnis jeweils `fs.statSync(path, {bigint: true})` mit dev und ino vergleichen. Dateisystemkennungen können wiederverwendet werden. Es gibt keine allgemeine Garantie über Volumes oder Plattformen hinweg.
5. Die Fälle „Ordner fehlt“ in [ticket-worktree](../../../../tests/unit/main/git/ticket-worktree.test.ts) und [worktree-cleanup](../../../../tests/unit/main/git/worktree-cleanup.test.ts) mit dem [Prüflauf](README.md) nachstellen.

## Prüfreihenfolge für 49, 57, 58, 62 und 67–68

1. Projekt und konkrete Arbeitskopie anhand der letzten bestätigten Bindung und aktueller physischer Hinweise auflösen. Abweichung, gelöschte Kopie, nicht überprüfbare Wurzel oder Mehrdeutigkeit sperren automatische Zuordnung. Ordnerwechsel und Rechtewechsel sind getrennte Entscheidungen.
2. Je Dateiverweis Arbeitskopie, relativen Pfad, bekannte Inhaltsversion sowie gegebenenfalls Git-Revision und Zeitpunkt speichern. Ereignisse zusätzlich an die ursprüngliche Ausführung binden. Keine stillschweigende Umleitung auf den momentan sichtbaren Branch.
3. Beim Öffnen eine veraltete Fassung kenntlich machen und eine konkrete Quelle wählen lassen. Vor dem Senden zusätzlich Empfänger und Rechte unmittelbar erneut prüfen. Eine fremde Wissensquelle gibt keine Projektdateien frei.
4. Beim Export aufgelöstes Ziel, zulässige Wurzel und Dateiversion oder erwartetes Fehlen an die Vorschau binden. Vor dem Schreiben erneut prüfen. Bei Linktausch, geänderter Version, anderem Ziel oder unklarem Ausgang anhalten und neu abgleichen. Der [Datei-Port](../../../../src/main/ports/environment-files.ts) kennt Inhaltsversionen und Erwartungen. Identischer Inhalt beweist keine identische Zielbindung.

Der aktuelle [Dateiadapter](../../../../src/main/adapters/node-files/write.ts) prüft in replaceWith den erwarteten Hash vor jedem Versuch und führt danach rename aus. Das sind zwei getrennte Operationen. Die Prüfung allein schließt eine Änderung durch einen anderen Prozess dazwischen nicht aus. Für 67 einen konkurrierenden Schreiber genau zwischen Prüfung und Austausch simulieren. Ohne belastbare Garantie den betroffenen Austausch anhalten und einen manuellen Abgleich anbieten.

Offen bleiben plattformspezifische Identitätswechsel, Volumewechsel und die tatsächliche Konkurrenzgarantie des Dateiadapters. Der übersprungene Windows-Symlinktest aus dem Claude-Adapter liefert dafür keinen Nachweis. In 67 vor Freigabe mit einem geeigneten Dateisystem und den erforderlichen Rechten prüfen.
