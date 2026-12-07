# 36: Herkunft im Raster anzeigen

**Früher:** `herkunft/01`

**What to build:** Im Raster zeigt jede Kachel, woher die Session kommt: **App** (Claude Desktop), **VS Code** oder **CLI**. Die Angabe steht mit passendem Symbol dort, wo heute der Ort steht („App“/„Terminal“/„Hintergrund“). Heute ist sie irreführend: Eine Session aus Claude Desktop zeigt „Terminal“, eine CLI-Session, die in Minimap offen ist, zeigt „App“.

Die Herkunft kommt aus dem Feld `entrypoint`, das in den Zeilen des Transkripts steht (`claude-desktop`, `claude-desktop-3p` → App; `claude-vscode` → VS Code; `cli` und alle übrigen Werte → CLI). So ist sie für laufende und beendete Sessions bekannt. Ob die Session gerade in Minimap offen ist, ändert die Anzeige nicht. Bei Hintergrund-Sessions kommt der Ort als Zusatz dazu: „CLI · Hintergrund“. Lässt sich keine Herkunft lesen, steht dort nichts (kein Raten).

Neuer Glossarbegriff **Herkunft** (_English_: Origin): aus welcher Oberfläche eine Session gestartet wurde. Er ist unabhängig von Ort und Status. Den Begriff **Ort** behält der Code. Anhängen, Umbenennen und Übernehmen hängen weiter davon ab und von `hostApp`; dieses Ticket ändert diese Regeln nicht.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Minimap liest die Herkunft jeder Session aus dem `entrypoint` ihres Transkripts. Wie bei den übrigen Dateien von Claude Code geschieht das nur im Adapter `claude-data`, und nur dieses eine Feld wird ausgewertet
- [x] Eine Session aus Claude Desktop zeigt in der Kachel „App“ mit App-Symbol, auch wenn sie läuft
- [x] Eine Session aus der VS-Code-Erweiterung zeigt „VS Code“
- [x] Eine CLI-Session zeigt „CLI“ mit Terminal-Symbol, egal ob sie in Minimap, in einem anderen Terminal oder gar nicht mehr läuft
- [x] Eine Hintergrund-Session zeigt „CLI · Hintergrund“ (bzw. die Herkunft plus „Hintergrund“)
- [x] Ohne lesbare Herkunft zeigt die Kachel „–“ wie zuvor beim Ort und keinen Fehler (geändert 2026-12-04, vorher: keine Angabe)
- [x] Tooltip der Angabe erklärt die Herkunft (DE und EN)
- [x] Texte auf Deutsch und Englisch; `GLOSSARY.md` hat den Begriff **Herkunft**
- [x] Unit-Tests für die Zuordnung `entrypoint` → Herkunft und für die Kachel (Desktop, VS Code, CLI, Hintergrund, unbekannt)
- [x] Der Satz „Läuft in der Claude-Desktop-App. Hier nur zum Lesen.“ in der Kachel bleibt wie bisher

## Comments

- Die App hat keine Mehrsprachigkeit, alle Texte sind deutsch. „DE und EN“ ließ sich daher nicht umsetzen; der Tooltip und die Wörter sind nur deutsch („App“, „VS Code“, „CLI“, „Hintergrund“). Die Kriterien „Tooltip (DE und EN)“ und „Texte auf Deutsch und Englisch“ bleiben darum offen. `GLOSSARY.md` hat den Begriff **Herkunft** (englisch: Origin).
- Einen Adapter `claude-data` gibt es in diesem Stand nicht. Das Feld liest der JSONL-Leser (`src/main/transcript/jsonl-reader.ts`) wie Modell und letzte Nachricht; die Zuordnung `entrypoint` -> Herkunft steht in `src/shared/session.ts` (`originOfEntrypoint`). Gelesen wird nur `entrypoint`, aus der jüngsten Zeile, die ihn nennt.
- Ohne Herkunft, aber im Hintergrund, steht „Hintergrund“ allein (der Ort ist bekannt, es wird nichts geraten).
- E2E ergänzt (2026-12-04, `describe('Herkunft')` in `tests/e2e/minimap.e2e.mjs`): Die Kachel ist gerendert geprüft für App, VS Code, CLI · Hintergrund und unbekannt („–“), mit Tooltip und je eigenem Symbol. Die Kachel ist damit per E2E statt per Unit-Test abgedeckt; die Zuordnung bleibt als Unit-Test.
- Geändert (2026-12-04, Wunsch des Nutzers): Ohne bekannte Herkunft zeigen Kachel, Kopfzeile, Auswahl und Umschalter wieder „–“ wie zuvor beim Ort, Tooltip „Herkunft unbekannt.“. `originWord` liefert dafür „–“.
- Tests: Zuordnung und Leser in `jsonl-reader.test.ts`, die Angabe (Wort, Symbol, Tooltip für App, VS Code, CLI, Hintergrund, unbekannt) als reine Funktionen in `src/renderer/src/status.test.ts`. Es gibt keine Komponenten-Tests im Repo (kein DOM-Testwerkzeug); die Kachel selbst ist nur über die Funktionen getestet, nicht gerendert oder von Hand angesehen.
- `npm run test:e2e`: ein bis zwei Tests schlagen wechselhaft fehl („verändert mit vielen Subagents weder Terminal noch seine Größe“, „nummeriert die Zeilen…“), auch ohne diese Änderung (im Ausgangsstand geprüft).
- Neues Symbol „code“ in `AppIcon.vue` für VS Code.
- Offen gehalten (2026-12-04): Die Punkte zu DE und EN warten auf die Übersetzung, die gerade über einen anderen Pull-Request kommt. Danach Tooltip und Wörter übersetzen und abhaken.
- Übersetzt (2026-12-05, Merge von `main` in `codex/windows-diagnostics`): Wörter und Tooltips stehen im Katalog (`status.origin`, `status.originBackground`, `status.originHint`, `status.originBackgroundHint`, `status.originUnknown`, DE und EN); die Ortswörter (`status.location`, `status.locationHint`) sind entfernt. Der Leser liegt jetzt im Adapter `src/main/adapters/claude-data/jsonl-reader.ts`. Englisch ist per Unit-Test (`status.test.ts`) geprüft, nicht in der laufenden App. Das „–“ ohne Herkunft bleibt wie vom Nutzer entschieden, obwohl der Feinschliff (L3) sonst keine Striche zeigt.
