# Über das Git-Kontrollzentrum lesen und lokale Änderungen bestätigen

Erweitert [ADR 0022](0022-git-leiste-liest-und-schreibt.md) für die optionale Hauptseite. Die feste Git-Erweiterung besitzt weiterhin die Adapter und den Zugriff auf den Checkout. Der Schalter entfernt die Oberfläche. Er ist keine Berechtigung für fremde Erweiterungen.

## Verlauf und Vorschau

Der bisherige Verlauf der Leiste behält seine erste Elternlinie. Mit expliziter Auswahl liest die Hauptseite einen begrenzten topologischen Ausschnitt über alle Referenzen, HEAD, einen vollständigen Branch-, Remote- oder Tag-Namen oder eine hexadezimale Commit-ID. Git filtert vor der Begrenzung nach Autor, Nachricht, Zeitraum und wörtlichem Pfad. Eine Pfadsuche über eine einzelne Linie darf Umbenennungen verfolgen.

Erlaubt sind außerdem for-each-ref, ls-tree, ls-files für ignorierte Dateien, cat-file für Blobs aus Baum und Index, blame, merge-base und diff zwischen zwei Revisionen. Keine Shell, keine freien Argumentlisten, keine externe Diff-Anwendung, kein Nachladen fehlender Objekte. Die Arbeitskopie liest der vorhandene begrenzte Dateizugriff. Binäre Inhalte und Überschreitungen müssen als solche oder als nicht verfügbar erkennbar sein.

## Lokale Aktionen

Der bestehende Aktionsdienst reserviert Arbeitskopie und Repository. Branch, Tag, Umbenennung des aktiven Branches, Stash ausgewählter Dateien, Cherry-pick, Revert, Merge, Rebase und Soft oder Mixed Reset sind manuelle Einzelaktionen. Der Hauptprozess prüft HEAD, Branch und laufende Operation vor der Rückfrage und erneut vor dem Start. Zum Bearbeiten der Historie muss der Benutzer auf einem sauberen Branch stehen. Kein Hard Reset, kein automatisches Stash, kein Push oder Wechsel beim Betrachten. Die Rückfrage nennt Ordner, Branch, Ausgangspunkt und das konkrete Ziel. Weiter, Abbruch und Überspringen sind an Git-Marker gebunden. Externe Git-Prozesse bleiben möglich. Eine Prüfung ist keine Sperre gegen diese Prozesse. Die Ausnahmen der manuellen Aktionen gelten nicht für Agenten und Workflows.

## Teilweises Vormerken

Nur ein vollständiger Textdiff einer vorhandenen regulären Datei mit gleichem Modus ist geeignet. Git liefert den Diff noch einmal. Weicht er ab, entfällt der Auftrag. Die Auswahl besteht aus einem Abschnitt und geänderten Zeilen. Der Hauptprozess baut den Patch aus dem frisch gelesenen Diff und den gewählten Zeilennummern. Ein privates temporäres Verzeichnis nimmt ihn für git apply mit --cached, --recount und bei Bedarf --reverse auf. Der Vorgang ändert den Index und lässt die Arbeitsdatei stehen.

## Gemeinsame Bedienwege

Bei Konflikten zeigt der bestehende Indexzugriff die Stufen 1 bis 3. Nur eine Datei innerhalb der Umgebung erhält ein Ziel im vorhandenen Editor. Vormerken und Konfliktauflösung nutzen dieselben Stores und Knöpfe wie die Leiste. Abbruch und Fortsetzung von Merge oder Rebase laufen über die vorhandenen Aktionen. Das Kontrollzentrum ergänzt die fehlenden Schritte für Cherry-pick, Revert und das Überspringen beim Rebase.

Ein Teil-Push erweitert [die manuelle Veröffentlichung](0025-manuell-committen-und-pushen.md). Der Auftrag trägt zusätzlich die gewählte Objekt-ID. Der Hauptprozess prüft, ob sie Vorfahr der geprüften Branchspitze ist. Die Freigabe benennt das bestehende Remote-Ziel, die übertragene Spitze und den Umfang. Laufende Prüfung, Zielwahl, Terminal und Prüfungen geänderter Commits sind dieselben wie beim vollständigen Push. Ein abgelehnter Teil-Push endet ohne Force-Angebot und ohne Wechsel des Upstreams.

PR-Liste, Synchronisation, Veröffentlichung und Merge bleiben in der PR-Erweiterung mit dem gemeinsamen GitHub-Zugang. Das Kontrollzentrum zeigt den bekannten Stand und ruft die vorhandene Synchronisation nur auf ausdrückliche Auswahl auf.

## Remote-Auswahl und flache Klone

Die lokale Referenzliste enthält die vollständigen Namen aller Branches und Tags. Ein Eintrag unter `refs/remotes/` erlaubt für sich allein keinen Netzwerkzugriff. Für Fetch werden die konfigurierten Namen aus dem vorhandenen Sync-Stand angeboten. Der Hauptprozess prüft den ausgewählten Namen unmittelbar vor dem Start gegen die aktuelle Git-Liste. Für flache Klone kann der Benutzer nach Rückfrage `git fetch --unshallow` anfordern. Beide Wege verwenden das sichtbare Git-Terminal und dieselbe Reservierung wie der bisherige Fetch. Die ursprüngliche Aktion ohne Remote-Auswahl behält ihr Verhalten.
## Lokale Änderungen und Nachweise

Der Rebase-Plan nennt vollständige Commit-IDs und geschlossene Aktionen. Der Git-Adapter schreibt die Anweisungen in eine private temporäre Datei. Eine neue Commit-Nachricht wird als Daten übergeben. Erlaubt sind bis zu 50 lineare Commits mit Elterncommit am aktuellen Branch, die keine lokal bekannte Remote-Referenz enthält. Vor und nach der Rückfrage prüft der Hauptprozess den Bereich, die Spitze, den Arbeitsstand und die Reservierung. Ein Aufteilen hält zum Vormerken einzelner Teile an. Fortsetzen und Abbrechen verwenden die bestehende Wiederherstellung.

Der Konflikteditor prüft die unaufgelösten Indexeinträge und den vollständigen Ausgangstext erneut. Die Arbeitsdatei erhält ihre bisherige Kodierungsmarke und Zeilenenden. Vormerken bleibt ausdrücklich getrennt.

Die Repository-Übersicht liest die vorhandenen Git-, Worktree- und PR-Stände. Ein identischer Branch-Name belegt keine Urheberschaft. Die Herkunft zeigt bestätigte Commit-Ereignisse mit identischer Objekt-ID getrennt von zugehörigen Arbeitsständen und PRs.
## Gemeinsamer Stand, Planung und Wiederherstellung

`useRepositoryState` fasst die beobachteten Zustände von Checkout, Arbeitskopie, Branches und Worktrees zusammen. Leiste, Kontrollzentren, Worktree-Ansicht und Ticketvergleich nutzen dieselben Quellen und zeigen fehlende Informationen als unbekannt. Die Ansicht ist kein atomarer Git-Lesevorgang. Für eine Schreibentscheidung gilt ausschließlich die erneute Prüfung im Hauptprozess.

`executePlan` koordiniert Vorschau, Bestätigung und erneute Prüfung für lokale Revisionen, interaktiven Rebase und Tag-Veröffentlichung. Ein Reflog-Eintrag lässt sich als unveränderliche Objekt-ID in einen neuen Branch übernehmen. Ein Worktree-Vergleich pinnt beide bekannten Spitzen. Offene Dateien werden pro Seite separat über die Worktree-API gelesen.

Remote-Änderungen akzeptieren einzelne HTTPS-Adressen ohne eingebettete Zugangsdaten oder die Form git@host:pfad. Abruf- und Push-Adresse müssen übereinstimmen. Eine Tag-Veröffentlichung nennt genau ein Objekt und ein Ziel unter refs/tags/. Ein abweichendes Ziel wird nicht überschrieben. Das lokale Löschen prüft die Objekt-ID auch im Git-Befehl.

Die Beobachtung eines Dateipfads in einer Session steht getrennt vom bestätigten Commit-Nachweis. Ein gleicher Pfad allein belegt keine Urheberschaft.
