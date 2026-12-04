# 01: Herkunft im Raster anzeigen

**What to build:** Im Raster zeigt jede Kachel, woher die Session kommt: **App** (Claude Desktop), **VS Code** oder **CLI**. Die Angabe steht mit passendem Symbol dort, wo heute der Ort steht („App“/„Terminal“/„Hintergrund“). Heute ist sie irreführend: Eine Session aus Claude Desktop zeigt „Terminal“, eine CLI-Session, die in Minimap offen ist, zeigt „App“.

Die Herkunft kommt aus dem Feld `entrypoint`, das in den Zeilen des Transkripts steht (`claude-desktop`, `claude-desktop-3p` → App; `claude-vscode` → VS Code; `cli` und alle übrigen Werte → CLI). So ist sie für laufende und beendete Sessions bekannt. Ob die Session gerade in Minimap offen ist, ändert die Anzeige nicht. Bei Hintergrund-Sessions kommt der Ort als Zusatz dazu: „CLI · Hintergrund“. Lässt sich keine Herkunft lesen, steht dort nichts (kein Raten).

Neuer Glossarbegriff **Herkunft** (_English_: Origin): aus welcher Oberfläche eine Session gestartet wurde. Er ist unabhängig von Ort und Status. Den Begriff **Ort** behält der Code. Anhängen, Umbenennen und Übernehmen hängen weiter davon ab und von `hostApp`; dieses Ticket ändert diese Regeln nicht.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Minimap liest die Herkunft jeder Session aus dem `entrypoint` ihres Transkripts. Wie bei den übrigen Dateien von Claude Code geschieht das nur im Adapter `claude-data`, und nur dieses eine Feld wird ausgewertet
- [ ] Eine Session aus Claude Desktop zeigt in der Kachel „App“ mit App-Symbol, auch wenn sie läuft
- [ ] Eine Session aus der VS-Code-Erweiterung zeigt „VS Code“
- [ ] Eine CLI-Session zeigt „CLI“ mit Terminal-Symbol, egal ob sie in Minimap, in einem anderen Terminal oder gar nicht mehr läuft
- [ ] Eine Hintergrund-Session zeigt „CLI · Hintergrund“ (bzw. die Herkunft plus „Hintergrund“)
- [ ] Ohne lesbare Herkunft zeigt die Kachel keine Angabe und keinen Fehler
- [ ] Tooltip der Angabe erklärt die Herkunft (DE und EN)
- [ ] Texte auf Deutsch und Englisch; `GLOSSARY.md` hat den Begriff **Herkunft**
- [ ] Unit-Tests für die Zuordnung `entrypoint` → Herkunft und für die Kachel (Desktop, VS Code, CLI, Hintergrund, unbekannt)
- [ ] Der Satz „Läuft in der Claude-Desktop-App. Hier nur zum Lesen.“ in der Kachel bleibt wie bisher
