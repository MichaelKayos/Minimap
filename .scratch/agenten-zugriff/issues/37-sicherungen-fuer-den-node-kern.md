# 37: Sicherungen für den Node-Kern: Regel für `electron` und Lauf `kern`

**What to build:** Zwei Prüfungen halten den Weg zu einem Kern unter reinem Node offen: Eine Regel lässt `electron` im Hauptprozess nur in `src/main/adapters/electron/` zu, und der Lauf `kern` des Spikes prüft in der CI, dass der Kern ohne Fenster unter Node startet.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 15

**Anforderungen:** A1

Hängt an keinem anderen Ticket und nicht an PR #351. Vorarbeit: Spike [Kern unter reinem Node](../../architecture/research/spikes/kern-unter-node/README.md) mit `run.mjs`, `electron-stub.mjs` und `register.mjs`. Der Kern unter Node selbst wird hier nicht gebaut (E15).

## Abnahmekriterien

- [ ] Ein Import von `electron` unter `src/main/` außerhalb von `src/main/adapters/electron/` lässt eine Prüfung scheitern, mit Datei und Regel in der Meldung. Die heutigen Ausnahmen (laut Spike fünf Dateien in `src/main/app` und `src/main/adapters/node-pty/win32/pty.ts`) stehen als Liste bei der Regel; eine neue Datei kommt nur über diese Liste dazu.
  - Prüfung: standard · Test der Regel: neue Datei mit dem Import scheitert, die gelisteten Dateien nicht · manual
- [ ] Der Lauf `kern` läuft in der CI nach dem Build: Er startet den Kern ohne Fenster unter reinem Node bis „bereit“ und baut ihn geordnet ab. Er scheitert, wenn der Kern dabei einen Teil von `electron` berührt, den die Liste des Laufs nicht kennt.
  - Prüfung: standard · Der Lauf ist grün auf dem Stand des Tickets und rot in einem Test mit einem zusätzlichen Zugriff auf `electron` · manual
- [ ] Die Dateien des Laufs liegen bei den Skripten oder Tests des Repos, nicht mehr nur unter `.scratch/`; der Bericht des Spikes verweist auf den neuen Ort.
  - Prüfung: standard · Der Lauf startet von seinem neuen Ort, der Verweis stimmt · manual
- [ ] Der Abschnitt „Zielarchitektur“ in `docs/architecture.md` nennt die Regel mit dem Werkzeug, das sie prüft, statt „niemand“; die Dauer des Laufs in der CI steht im Ticket.
  - Prüfung: standard · Abschnitt mit der Regel verglichen; Dauer aus dem Lauf · manual

## Comments

### 25. Dezember 2026: gebaut

- **Regel:** `allowedModules.electron` in `eslint.config.js` lässt `electron` nur noch in `src/main/adapters/electron/` und `src/preload/` zu, dazu in den sechs Dateien der Liste `electronExceptions`. Der PTY-Helfer unter Windows ist dafür aus `eslint-suppressions.json` in die Liste gezogen. Ein Eintrag, der `electron` nicht mehr importiert, scheitert im Test.
- **Neuer Ort des Laufs:** `tests/node-core/` (`npm run build && npm run test:kern`). Die Liste der bekannten Glieder steht in `electron-stub.mjs`.
- **Abweichung vom Spike:** Der Lauf nimmt keinen zweiten Bau mit eigenem Einstieg, sondern den unveränderten Build und `minimap autopilot <Ordner> --json`, mit nachgebautem Claude wie `tests/autopilot-cli/linux.mjs`. Beide teilen sich `tests/autopilot-cli/environment.mjs`.
- **Neu gegenüber der Liste des Spikes:** `app.removeListener`, berührt beim Abbau.
- **Dauer lokal** (Linux, 4 Kerne): „bereit“ nach rund 0,8 s, der ganze Lauf rund 6 s, davon 5 s Beobachten. Das System-Git war mit 2.43 zu alt für die Vorprüfung (ab 2.45); für die Messung meldete ein Ersatz im PATH des Laufs eine neuere Version.
- **Dauer in der CI:** bereit nach 1026 ms, ganzer Lauf 6069 ms (Lauf 51816822153, Job „Build und PTY (Linux)“, Schritt „Kern unter reinem Node“, Commit `d26c234ad`).

### 2026-12-25: Befunde KERN-1 bis KERN-3 behoben

Aus dem Review „Kern abgesichert“. Jeder Befund ist zuerst mit einem Test nachgestellt, der vor der Änderung rot war.

- **KERN-1:** `sourcesOf` in `eslint.config.js` meldet auch `import()` mit Backticks ohne Ausdruck und das Laden über `createRequire`, für jedes Modul in `allowedModules` mit `source`. In einer Datei, die `createRequire` nennt, zählt jeder Aufruf mit dem Modul als erstem Argument. Damit fallen auch `const require = createRequire(…); require('electron')`, ein anderer Name der Variablen und ein umbenannter Import auf; vorher meldete das keine Regel. Der Quelltext unter `src/main`, `src/shared`, `src/preload` und `src/extension-host` bleibt ohne Meldung. Nicht erkannt: ein Modulname, der erst zur Laufzeit entsteht. Beleg: `tests/lint/luecken-der-regeln.test.ts`.
- **KERN-2:** Der Ersatz im Lauf `kern` exportiert immer alle Namen von `electron` (aus `electron.d.ts`), je mit Aufzeichner. `import()`, `import()` mit `?.` und `createRequire` neben einem benannten Import machen den Lauf rot. Beleg: `tests/unit/scripts/node-core.platform.test.ts`.
- **KERN-3:** `run.mjs` löst seinen Ordner mit `realpath` auf. Nachgestellt unter Linux mit einem Verweis als `TMPDIR`: ohne die Änderung endet der Lauf am echten Build mit `trust` und Exit 6, mit ihr ist er grün. Auf einem Mac lief es nicht. Beleg: Test in derselben Datei, dazu der Lauf am Build.
- **Lauf am echten Build:** lokal unter Linux grün, „bereit“ nach 1,3 s, ganzer Lauf 6,4 s. Das System-Git ist hier 2.43; für diesen Lauf meldete ein Ersatz im PATH die Version 2.47. Der Lauf in der CI und seine Dauer bleiben offen.
- 2026-12-25, Nachbefunde behoben: KERN-N1 (ein Anker von `createRequire`, der keine lesbare Datei ist, zählt als „electron als ganzes Modul“, statt dass der Hook wirft) und KERN-N2 (die Regel zu `createRequire` sieht Aufrufe von Methoden wie `map.get('electron')` nicht mehr an). Beide Tests waren vorher rot. Die Adressen der zwei Ersatzmodule in `register.mjs` leiten sich jetzt aus dem Ersatz ab, weil fallow dahinter fehlende Dateien meldete.
- 2026-12-25, KERN-N3 behoben: Die Regel zu `createRequire` meldet auch `(createRequire(…) as …)(…)` und `load!(…)`, je mit Test. Nicht erkannt bleibt ein Lader als Eigenschaft (`m.load(…)`, `this.load(…)`); im Bestand kommt er nicht vor.
