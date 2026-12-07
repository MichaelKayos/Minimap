# 05: Ordner aus Git klonen

**Früher:** `git-clone/01`

**What to build:** Auf der Startseite steht neben „Ordner öffnen“ ein zweiter Knopf „Aus Git klonen“ (_English_: „Clone from Git“). Der Nutzer gibt eine Git-URL ein und wählt einen übergeordneten Ordner. Minimap klont das Repository dorthin und öffnet den neuen Ordner danach wie über „Ordner öffnen“. Der Knopf erscheint nur, wenn Minimap ein installiertes Git findet.

Entscheidungen des Nutzers:
- Ablauf: URL eingeben → übergeordneten Ordner im System-Dialog wählen → Minimap schlägt den Ordnernamen aus der URL vor (`https://github.com/a/minimap.git` → `minimap`), der Nutzer kann ihn vor dem Start ändern → Klonen → `openEnvironment(<Ziel>)`. Damit landet der Ordner auch in der Liste der zuletzt geöffneten.
- Ohne Git ist der Knopf ausgeblendet, ohne Hinweis.
- Umfang v1: einfaches `git clone --recurse-submodules`. Keine Wahl des Branches, kein flacher Klon (shallow clone).
- Fortschritt: Die Startseite zeigt den Klon als Liste von Schritten (wie beim Aufbau einer Session, `start-steps.ts`), etwa „Repository wird geklont“. Darunter läuft `git clone` sichtbar in einem Terminal (node-pty). So funktionieren Abfragen von Git (Benutzername, Passwort, SSH-Passphrase, Host-Schlüssel) ohne Sonderfall.

### Git finden

Minimap ruft `git` bisher nicht auf: Der Branch wird aus den Dateien gelesen (`src/main/git/branch.ts`). Neu ist ein Adapter hinter einem Port, der Git einmal beim Start auflöst und das Ergebnis zwischenspeichert:
- Auflösen über die Login-Shell wie bei `claude` (ADR 0007). Sonst fehlt einer aus dem Finder gestarteten App unter macOS das Git aus Homebrew.
- **macOS:** `/usr/bin/git` gibt es auch ohne Command Line Tools. Ein Aufruf öffnet dann den Installationsdialog des Systems. Vorher `xcode-select -p` prüfen; schlägt das fehl und gibt es kein anderes Git im `PATH`, gilt Git als nicht installiert.
- Gefunden heißt: `git --version` endet mit Exit-Code 0.
- Neue Vertragseinträge im Bereich Umgebungen (`src/shared/contract/environments.ts`), etwa `environments.gitAvailable` und `environments.clone`.

### Klonen

- Die URL wird hinter `--` übergeben (`git clone --recurse-submodules -- <url> <ziel>`), damit eine „URL“ mit führendem `-` keine Optionen einschleust. Leere URL oder URL mit Zeilenumbruch: abgelehnt, bevor Git startet.
- Den übergeordneten Ordner wählt der Hauptprozess im Dialog, nicht die Oberfläche. Es bleibt bei der Regel aus `open-environment.ts`: Neue Pfade kommen nur über den Dialog. Der Ordnername darf keine Pfadtrenner, kein `..` und keine unter Windows verbotenen Zeichen enthalten.
- Existiert `<parent>/<name>` schon und ist nicht leer: verständlicher Fehler vor dem Start, kein Klon.
- Abbrechen während des Klons beendet den Prozess und löscht den halb geklonten Ordner, aber nur, wenn Minimap ihn angelegt hat. Ebenso nach einem Fehlschlag.
- Fehler (Netz, Zugriff verweigert, Repo nicht gefunden) zeigt die Startseite als Hinweis (wie U8). Die Ausgabe von Git bleibt im Terminal lesbar.
- Je Fenster nur ein Klon gleichzeitig, auch nach einem Doppelklick (wie `choosing` in `chooseEnvironment`).

### Begriffe

`GLOSSARY.md` bekommt einen Eintrag **Klonen** (_English_: Clone). Sichtbar heißt das Ergebnis weiter „Ordner“, nicht „Projekt“ oder „Repo“.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Git installiert: Die Startseite zeigt „Aus Git klonen“ neben „Ordner öffnen“
- [ ] Kein Git gefunden: Der Knopf fehlt, ohne Hinweis und ohne Fehler
- [ ] macOS ohne Command Line Tools: Beim Start erscheint kein Installationsdialog des Systems, der Knopf fehlt
- [ ] Git wird über die Login-Shell aufgelöst (ADR 0007) und nur einmal je App-Start geprüft
- [ ] Öffentliche HTTPS-URL: Klon in `<parent>/<name aus URL>`, danach öffnet sich das Fenster des neuen Ordners, und er steht in der Liste der zuletzt geöffneten
- [ ] Der vorgeschlagene Ordnername lässt sich vor dem Start ändern; ungültige Namen werden abgelehnt
- [ ] Zielordner existiert und ist nicht leer: Fehler vor dem Start, nichts wird angelegt oder überschrieben
- [ ] Privates Repo: Abfragen von Git (Passwort, SSH-Passphrase, Host-Schlüssel) lassen sich im Terminal beantworten
- [ ] Abbrechen beendet `git` und entfernt den angelegten Ordner; ein schon vorher vorhandener leerer Ordner bleibt
- [ ] Fehlgeschlagener Klon (falsche URL, kein Netz): Hinweis auf der Startseite, angelegter Ordner entfernt
- [ ] URL mit führendem `-` wird nicht als Option von Git gelesen (Test)
- [ ] Submodule werden mitgeklont
- [ ] Unit-Tests für Git-Erkennung (gefunden, fehlt, macOS-Stub), Ordnername aus URL (HTTPS, SSH `git@host:a/b.git`, ohne `.git`, mit `/` am Ende) und Prüfung des Ordnernamens, unter macOS- und Windows-Pfaden
- [ ] Texte auf Deutsch und Englisch im Katalog (`src/shared/i18n/`)
- [ ] Eintrag **Klonen** in `GLOSSARY.md`
- [ ] In der laufenden App geprüft (E2E mit einem lokalen Repo als URL, ohne Netz)

## Comments
