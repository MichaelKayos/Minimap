# 10: Oberfläche I: Umgebung, Kopf, Kacheln, Umschalter, Status

**Früher:** `i18n/05`

**What to build:** Die Hauptansicht über den Katalog: `EnvironmentView`, `SessionHeader`, `SessionTile`, `SessionSwitcher`, `SessionPicker`, `SplitSessionButton`, `SplitDivider`, `EdgeDropZones`, `SubagentList`, `TerminalPane`, `LoadingNotice`, `status.ts`, `stores/terminals.ts`, `shared/session.ts` (Bezeichnungen).

- Texte in `title`, `aria-label`, `placeholder` gehören dazu.
- Tabellen auf Modulebene (etwa Status → Wort) werden zu Funktionen der Nachrichten oder `computed`, sonst schalten sie nicht um.
- Wörter für den Status wie im Glossar (*needs you*, *ready*, *running*, *ended*).

**Blocked by:** 06

**Status:** resolved

- [x] Kein deutscher Text der Art A mehr in diesen Dateien
- [x] Umschalten ändert Kacheln, Kopf und Status sofort, auch bei laufenden Sessions
- [x] Vorhandene Tests (`split-view`, `status`, …) laufen; wo sie Text prüfen, in beiden Sprachen

## Comments

- Umgesetzt: `EnvironmentView`, `SessionHeader`, `SessionTile`, `SessionSwitcher`, `SessionPicker`, `SplitSessionButton`, `SplitDivider`, `EdgeDropZones`, `SubagentList`, `TerminalPane`, `TakeOverHint`, `App.vue`, `stores/terminals.ts` (Kontextmenü der Kachel, Grund bei gesperrtem „Beenden“, Titel „Unbenannte Session“). Texte im Abschnitt `environment` (`src/shared/i18n/de|en/environment.ts`), gruppiert je Komponente; „startet“, „Neue Session“, „Unbenannte Session“ einmal unter `environment.common`. `LoadingNotice` hat keinen eigenen Text, nur seine Aufrufer. `status.ts` war schon umgestellt. In `stores/explorer.ts`, `stores/sessions.ts`, `split-view.ts`, `terminal-*.ts`, `insert-target.ts`, `file-drag.ts`, `mention.ts` gab es keinen Text der Art A.
- Die Zeile „… gescheitert“ in Kachel und neuer Kachel nimmt `start.steps.failed` aus dem Abschnitt `start`, statt einen zweiten Eintrag anzulegen.
- Sätze mit `<code>/bg</code>` und `<kbd>←</kbd>` sind in Stücke vor/zwischen/nach dem Markup geteilt; `/bg` selbst kommt nie aus dem Katalog (Art C).
- Die Programme ohne Terminal („in der Claude-Desktop-App“, „in VS Code“) stehen im Katalog als ganzer Satz je `HostApp` (`environment.tile.runsInHostApp`, `environment.stop.blockedByHostApp`), nicht als Satzteil.
- **Offen, darum Punkt 1 nicht abgehakt:** `src/shared/session.ts` war nicht Teil dieses Auftrags. Dort sind `hostAppPhrases` (noch von `ReadingView.vue` benutzt) und `renameBlock` (Gründe wie „Geht, sobald die Session frei ist.“) noch deutsch. Im Kontextmenü der Kachel steht dadurch „Rename: Geht, sobald …“, bis `renameBlock` umgestellt ist.
- Bekannte Grenze: Der Titel eines laufenden Beendens („Unbenannte Session“) und die Meldungen im Terminal („claude attach“ beendet / Öffnen nicht möglich) werden beim Entstehen übersetzt und bleiben nach dem Umschalten in der alten Sprache stehen, wie in spec.md 4.4.
- Nicht in der laufenden App geprüft: Punkt 2 gilt nach Bauart (alle Texte über `useMessages()`/`m()` beim Zeichnen, keine Tabellen auf Modulebene), Umschalten mit laufenden Sessions wurde nicht von Hand ausprobiert.
- Tests: `npx vitest run src/renderer src/shared/i18n` grün (208). Keiner der Tests dieser Dateien prüft Text der Oberfläche, darum keine neuen Tests in zwei Sprachen. `vue-tsc -p tsconfig.web.json` ohne Fehler in diesen Dateien (übrige Fehler aus parallelen Tickets: `en/failures.ts`, Vorschau).
- Nachtrag bei der Zusammenführung: `renameBlock` (`shared/session.ts`) bekommt den Katalog jetzt als Pflicht-Parameter (Ticket 04 hatte ihn optional mit Deutsch als Vorgabe); `RenameButton`, `RenameDialog` und `stores/terminals.ts` geben ihn mit. `hostAppPhrases` ist entfernt. Der Wächter aus 09 findet in diesen Dateien keinen festen Text mehr.
- Feinschliff 23 (4. Dezember 2026): zweites Kriterium wieder geöffnet. Es galt nur nach Bauart. Die E2E prüft nach dem Umschalten nur `lang` und eine Beschriftung des Rasters, keine Kachel mit laufender Session. Offen: mit laufenden Sessions umschalten und Kacheln, Kopfzeile und Status ansehen (in der laufenden App zu prüfen, Agent mit Computer-Use oder Luis).
- Geprüft 4. Dezember 2026 (Feinschliff 24): in der paketierten App mit fünf laufenden Sessions (echtes `claude`, `D:\\Projects\\test`) über das Menü Ansicht → Sprache umgeschaltet: Deutsch → English → Deutsch, ohne Neuladen (eine Marke im `window` blieb erhalten). Kopf (Zähler „braucht dich/frei/läuft“ → „needs you/ready/running“, „Beendet“ → „Ended“, „Datei suchen“ → „Find file“), Kacheln („frei“ → „ready“, „Neue Session“ → „New session“) und App-Menü wechselten sofort. Nur die unsichtbare Ansage für Bildschirmleser behielt „Session bereit“: Sie ist eine vergangene Ansage, kein gezeigter Status, und bleibt so. Bilder: `technik/assets/feinschliff/24-messung/umgebung-deutsch.png`, `umgebung-englisch.png`.
