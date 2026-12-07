# 09: Fehlermeldungen (`Failure.message`)

**Früher:** `i18n/04`

**What to build:** Jede `Failure`, die der Hauptprozess baut, trägt ihre Meldung in der aktuellen Sprache. Bezug: [Plan](../specs/i18n.md), Abschnitt 4.4.

- Dateien: `rename/rename.ts`, `new-session.ts`, `resume.ts`, `claude-check.ts`, `terminals.ts`, `platform/*`, `ipc/router.ts`, `failed.ts`.
- Text der Art C bleibt unberührt: alles, was an `claude` geht oder auf dessen Bildschirm gesucht wird (`rename/prompt-screen.ts`, Argumente in `new-session.ts`).
- Meldungen von `claude` selbst (stderr bei `cli-failed`) und `unexpected(error)` mit der Meldung eines `Error` bleiben, wie sie sind.
- Meldungen, die nur ins Log gehen (Art B), bleiben deutsch.

**Blocked by:** 06

**Status:** resolved

- [x] Jede selbst gebaute `Failure.message` kommt aus dem Katalog
- [x] Die Unit-Tests der Dateien prüfen Art und Meldung in beiden Sprachen, wo sie heute die Meldung prüfen
- [x] `rename/prompt-screen.ts` und die Argumente an `claude` sind unverändert (Diff leer)

## Comments

- Katalog: Abschnitt `failures` (`src/shared/i18n/de|en/failures.ts`), nach Ort gegliedert (`common`, `renameBlock`, `rename`, `newSession`, `resume`, `claudeCheck`, `stop`, `terminal`, `platform`, `explorer`, `router`). Ausgabe von `claude` und `String(error)` hängt der Aufrufer roh an; Befehlsnamen wie `claude --bg` stehen in beiden Sprachen gleich. Keine Satzteile mehr (`started`, `unchecked(why)`, `fate` sind ganze Sätze im Katalog).
- Über die Liste hinaus übersetzt, weil die Meldung in der Oberfläche ankommt: `stop.ts` (Dialog-Detail beim Beenden), `terminals.ts`, `ipc/routes/terminal.ts`, `ipc/routes/window.ts` (abgewiesene Anfrage), `explorer/open-entry.ts`, `sessions/activity.ts` (landet in Meldungen von `new-session`), `windows-pty.ts` (Text im Terminal).
- `ipc/router.ts`: übersetzt, weil die Ablehnung auch zur Oberfläche geht. Für jeden `Error`, der gezeigt und protokolliert wird (`router.ts`, `stop.ts`, `sessions/activity.ts`, `platform/*`), folgt die Zeile im Protokoll damit der Sprache der App.
- Worker und Hilfsprozess kennen die Sprache nicht: `platform/windows-command.ts` bekommt die zwei Meldungen über `workerData.texts`; `windows-pty-process.ts` schickt `open-failed` mit dem Fehler, den Text baut `windows-pty.ts`.
- `shared/session.ts`: `renameBlock(session, m = messagesFor('de'))`. Der Hauptprozess gibt `messages()` mit; die Aufrufe in der Oberfläche (`RenameButton.vue`, `RenameDialog.vue`, `stores/terminals.ts`) zeigen den Grund deutsch, bis sie `t.value` mitgeben (Tickets 05/07). `hostAppPhrases` ist entfernt: Niemand nutzt es mehr.
- `shared/claude-check.ts`: `fix.action` bleibt `'Installieren' | 'Aktualisieren'`, als Schlüssel: `StartupHint.vue` übersetzt ihn selbst. `missing` kommt aus dem Katalog.
- Bleibt deutsch (Art B): `platformFor` (wirft beim Laden, vor jeder Sprache), `shellVariables` der Login-Shell (nur Protokoll), `Keine kurze ID …` in `ipc/routes/terminal.ts` (nur Protokoll), alle `logError`-Texte. `preview-watch.ts` (`fehlt`, `ohne Ziel`, `nach außen`) sind Vergleichswerte, keine Anzeige.
- Offen, nicht in diesem Ticket: `platform.showInFolderLabel` (`Im Finder zeigen` / `Im Datei-Explorer zeigen`) ist eine Menübeschriftung für `explorer/context-menu.ts` (Ticket 02).
- Unit-Tests auf Englisch: `rename.test.ts`, `new-session.test.ts`, `stop.test.ts`, `ipc/router.test.ts`, je mit Rückstellung auf `de`.
