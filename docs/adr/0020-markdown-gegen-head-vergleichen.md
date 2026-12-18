# 0020 – Markdown gegen den lokalen Git-Stand vergleichen

Entschieden am 12. Dezember 2026 für dateien/78. Ergänzt [0016](0016-git-nur-fuer-worktrees.md) und [0017](0017-git-status-in-der-statusleiste.md) um einen ausdrücklich gewählten Lesezugriff.

## Entscheidung

Der Aufruf beginnt erst bei der Auswahl „Git HEAD“. Das Hauptprogramm bestimmt den Ordner anhand des Absenderfensters. `locateGit` findet die zugehörige Arbeitskopie einschließlich verknüpfter Worktrees. Für eine Umgebung in einem Unterordner wird der relative Dokumentpfad bis zum Wurzelordner dieser Arbeitskopie ergänzt. Der Vertrag nimmt ausschließlich relative Markdown-Pfade an.

Der Port `GitCli` erhält zwei benannte Methoden. `headEntry` liest mit `--no-lazy-fetch --no-replace-objects --literal-pathspecs ls-tree -zl HEAD -- <Pfad>` genau einen wörtlichen Eintrag. Nur eine gewöhnliche Datei mit identischem Pfad, vollständiger Objektkennung und höchstens 1 MiB kommt infrage. `readBlob` liest danach mit `--no-lazy-fetch --no-replace-objects cat-file blob <Objektkennung>` die unveränderlichen Bytes dieses Eintrags. Die Versionskennung ist die Objektkennung des Inhalts. Ein Branchwechsel zwischen beiden Aufrufen kann den Text daher nicht einem fremden Stand zuordnen.

## Folgen

Kein Checkout, Nachladen fehlender Objekte, Schreiben der Konfiguration oder Zugriff auf Indexinhalte. Git-Versionen ohne die benötigten Optionen können den Vergleich nicht liefern. Die App versucht keinen weniger eingeschränkten Aufruf. Binärdaten, abweichende Bytezahlen und dekodierte Ersetzungszeichen erhalten keine Vergleichsbasis. Das vermeidet einen verfälschten Vergleich, schließt aber auch absichtlich eingegebenes U+FFFD aus. Ein fehlender Stand blockiert die übrigen Basen nicht.
