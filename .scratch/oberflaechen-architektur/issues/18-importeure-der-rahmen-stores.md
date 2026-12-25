---
stage: verify
---

# 18: Die Liste der Importeure der Rahmen-Stores

**What to build:** Für den Store `view` und jeden weiteren Store, den Ticket 16 als Rahmen führt, steht fest, welche Dateien außerhalb des Rahmens ihn heute importieren.

**Type:** task

**Blocked by:** 16

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 0 · Entscheidungen 17, 31, 53

**Anforderungen:** A17

## Abnahmekriterien

- [x] Die Listen liegen je Bereich der importierenden Dateien in einer eigenen Datei, ein Eintrag je Zeile: Umzüge verschiedener Bereiche ändern so nie dieselbe Datei.
  - Prüfung: standard · Ein Bereich, eine Datei; der Test liest alle Dateien des Ordners · test
  - Beleg: test · importeure-der-rahmen-stores.test.ts, 17 Tests im CI-Lauf 51795536321 „Entwurf grün“ · 68afc9ecd
- [x] Je Rahmen-Store gibt es eine Liste der Dateien außerhalb des Rahmens, die ihn importieren (Store `view`: 142 Dateien unter `src` nach der Nachzählung).
  - Prüfung: standard · Zählung im Kommentar stimmt mit der Liste · manual
  - Beleg: test · 500 Zeilen für 24 Rahmen-Stores, je Zeile Datei und Store; importeure-der-rahmen-stores.test.ts, 16 Tests im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Ein Test scheitert, wenn eine Liste einen Eintrag führt, dessen Import es nicht mehr gibt. Neue Importe meldet er in Stufe 0 nur; scharf stellt ihn Ticket 25.
  - Prüfung: standard · Unit-Test, rot bei verwaistem Eintrag · test
  - Beleg: test · importeure-der-rahmen-stores.test.ts, 16 Tests im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Der Ausgangswert je Store steht im Plan unter „Ziel“.
  - Prüfung: standard · Zeile der Ziel-Tabelle nachgeführt · manual
  - Beleg: commit · Plan, Abschnitt „Ziel“ · f7e1724df

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, gebaut auf `d1e1bb08a` (Tickets 16, 17, 19 und 20 gemergt).
  - **Ort:** `scripts/quality/app-frame/store-importers/<bereich>.txt`, 33 Dateien, Zeile `<von> → <store>`, sortiert. Leser und Vergleich in `scripts/lib/app-frame.mjs` (`judgeStoreImporters`, teilt sich den Vergleich mit `judgeFrameImports`), Rechnung `frameStoreImporters` in `tests/lint/rahmen-liste.ts` mit Importgraph und Zonen aus Ticket 16 und 17, Test `tests/lint/importeure-der-rahmen-stores.test.ts`.
  - **Zählung:** 499 Importe in 299 Dateien, 23 der 33 Rahmen-Stores. Dateien je Store: `environment` 80, `view` 79, `settings` 50, `dialogs` 47, `notices` 40, `plugin-slots` 32, `drawer` 23, `startup` 22, `view-panes` 21, `view-open` 18, `view-tabs` 16, `right-sidebar` 15, `drag` 12, `overlays` 11, `sidebar` 9, `leave-guards` 6, `document-focus` 5, `plugin-register` 4, `view-history` 4, `reading-positions` 2, `start-report` 1, `user-extensions` 1, `workspace-library` 1. Ohne Importeur außerhalb: `extension-trust`, `layout-memory`, `page-filters`, `plugin-failures`, `project-start`, `setup`, `user-extension-parts`, `user-extension-status`, `view-frame`, `workspace-switcher`.
  - **`view`, 79 statt 142:** Die Nachzählung zählte am 24.12.2026 alle Dateien unter `src`, auch die des Rahmens. Seitdem ist der Store geteilt; viele Dateien importieren nur noch einen Teil. Heute importieren 115 Dateien `view`, 36 davon im Rahmen. `view`, `view-tabs`, `view-panes`, `view-open` und `view-frame` zusammen: 98 Dateien außerhalb, mit `view-history` 99.
  - **Was außerhalb ist:** jede Datei unter `src/renderer/src`, die nicht zur Zone `frame` gehört. Also auch die Renderer-Teile der Erweiterungen (`plugins/<id>`, sie melden Ansichten an, A17 meint sie), die Fachdateien im Ordner des Rahmens (sie gehören ihrem Bereich und ziehen dorthin) und gemeinsame Dateien (`common.txt`: `use-menu-focus`, `capabilities`; A17 nimmt nur den Rahmen aus). Typ-Importe zählen mit wie in Ticket 17.
  - **Host der Erweiterungen:** `plugins/index.ts` und `plugins/leaving.ts` gehören nach `.fallowrc.frame.jsonc` nicht zum Rahmen und stehen mit 5 Importen in `host.txt`. Offen: Der Plan zählt das Register zum Rahmen; dann fiele diese Datei weg. Vorschlag: zum Rahmen zählen, wenn das Register aus Stufe 1 steht.
  - **Welcher Bereich:** bei `components/<ordner>/` der Ordner (der Test prüft es), darum auch `environment-file.txt`, obwohl der Ordner zur Erweiterung `settings` gehört; bei Stores, Composables, Dialogen und Fachdateien der Inhalt, gleich den Listen unter `imports/`, wo die Datei dort steht. Nicht vom Ordner der Nutzer abgeleitet: `use-login-terminal` Konten, `mcp-endpoint` und `mcp-project` Agentenzugriff (mit MCP-Server), `use-worktree-diff` Git (Ticket 16), `visual-review` Board, `studio-exchange` Interaktionen, `markdown-handoff` Vorschau, `worktree-files` Worktrees, `plugins/design-studio` Studio.
  - **`ohne-bereich.txt`:** `EnvironmentDialogs.vue` und `EnvironmentQuestions.vue` (Sammelwirte für mehrere Bereiche), `use-recent-opens` (Klasse offen, Ticket 16).
  - **Noch ohne Liste:** `sandbox`, `app-commands` und `recent-items`, ihre Klasse ist offen. Würden sie Rahmen, kämen nur drei Zeilen dazu, alle für `recent-items` (`use-inbox-frame`, `use-open-file`, `use-recent-opens`). Nachtragen: Store in `classes.json` unter `frame` eintragen, den Test starten und die gemeldeten Zeilen in die Listen übernehmen.
  - **Rot und gemeldet:** Der Test zeigt beides an Proben und an den echten Listen. Von Hand geprüft und verworfen: Eine erfundene Zeile in `costs.txt` ist rot, die Meldung nennt Datei und Zeile; ein neuer Import von `stores/drag` in `CostsPage.vue` steht in der Ausgabe („Neuer Import eines Rahmen-Stores von außerhalb des Rahmens (1), nur gemeldet“), der Test bleibt grün. Ticket 25 ändert nur `STORE_IMPORTERS_ENFORCED`.
  - **Grenze:** Bis dahin fällt ein neuer Importeur nur auf, wenn jemand die Ausgabe des Laufs liest.
  - Geprüft: der neue Test (14 Tests) und `rahmen-liste.test.ts` (53, unverändert) grün, `tsc` für `tsconfig.node.json` und `tsconfig.scripts.json`, `fallow dead-code`, ESLint, oxlint und oxfmt auf die geänderten Dateien.
- 2026-12-25, nach dem Merge mit Entscheidung 79 und der Nacharbeit zu 03: `sandbox`, `app-commands` und `recent-items` sind Rahmen-Stores, `use-recent-opens` ist Rahmen. Dazu kommen zwei Zeilen für `recent-items` (`use-open-file` in `preview.txt`, `use-inbox-frame` in `agent-inbox.txt`), die Zeile von `use-recent-opens` fällt weg, `attach-turns` steht mit seinem neuen Pfad. Stand: 500 Importe in 299 Dateien, 24 der 36 Rahmen-Stores. „Noch ohne Liste“ oben ist damit erledigt.
- 2026-12-25, berichtigt nach dem Review: Ticket 25 ändert nicht nur `STORE_IMPORTERS_ENFORCED`, es braucht auch eine Obergrenze für die Listen (dort als Kriterium). `view` und seine Teile importieren nach Entscheidung 79 außerhalb des Rahmens 97 Dateien, mit `view-history` 98.
- 2026-12-25, Befunde aus dem Review behoben (IMPORTEURE-1, 3 bis 6): Der Vergleich an den echten Listen hängt nicht mehr an den Importen des Repos, ein neuer Import bleibt gemeldet statt rot. Die Zahl der Zeilen steht als `LINES` im Test (500), ein Import samt neuer Zeile ist rot. Jede Zeile muss `<von> → <store>` heißen. Der Test läuft in `check:push` und im Entwurf und schreibt einen neuen Import auf GitHub als Anmerkung (`::warning`, örtlich mit `GITHUB_ACTIONS=1` gesehen, nicht in der CI). Die Meldung nennt bei verwaisten Zeilen auch den Umzug der Datei. Proben von Hand, danach verworfen: neuer Import in `use-autopilot-switch.ts` grün mit Meldung; dazu die Zeile rot; Zeile mit `->` rot.
- 2026-12-25, `main` mit #333 und #378 gemergt: Die Zeile von `use-autopilot-switch` ist gestrichen, `LINES` 498; ihr Nachfolger `use-mark-switch` und sechs weitere neue Importe werden nur gemeldet und stehen nicht auf den Listen (`LibraryBar`, `AutopilotList` zweimal, `use-autopilot-templates`, `use-claim-release`, `use-project-choices`).
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei. Grenze: Bis Ticket 25 wird ein neuer Importeur nur gemeldet, nicht verhindert.
- 2026-12-25, nach dem Review der Haken (`ticket-urteile-rahmen-m1.md`): Kriterium 1 wieder offen, zurück aus der Prüfspalte: `LINES` zählt über alle Listen (TICKET-3).
- 2026-12-25, TICKET-3 behoben: Jede Liste nennt in ihrer ersten Zeile, wie viele Einträge folgen (`Zeilen: <n>`); die Summe `LINES` im Test entfällt. Die Prüfung teilt sich der Ordner mit den Ausgangslisten aus Ticket 17 (`scripts/lib/app-frame.mjs`), die Proben dazu stehen für beide Ordner in `rahmen-liste.test.ts`. Ein neuer Import ohne Zeile bleibt nur gemeldet (Ticket 25). Zwei Wegwerf-Branches mit Streichungen in verschiedenen Listen mergen ohne Konflikt und sind danach grün (Ticket 17).
  - **Grenze:** Ein Tausch innerhalb derselben Liste fällt nur im Diff auf, ebenso, wer Zahl und Zeile zusammen erhöht oder eine neue Liste anlegt. Warum kein Vergleich mit `origin/main` gebaut ist, steht im Kommentar von Ticket 17.
- 2026-12-25, TICKET-5 bis 7 behoben, zusammen mit TICKET-4 (Kommentar in Ticket 17): Eine neue Listendatei unter `store-importers/` ist rot, auch solange ihr Import nur gemeldet wird. Ist eine Liste gelöscht, deren Importe es noch gibt, nennt die Meldung neben den Importen die fehlende Datei. Ein fehlender Ordner zählt als leer.
  - **Grenze bis Ticket 25:** Rot ist die gelöschte Liste nicht, ebenso wenig eine gestrichene Zeile mit gesenkter Zahl, deren Import bleibt. Beides ist von einem neuen Importeur nicht zu unterscheiden, und den meldet der Test in Stufe 0 nur. Mit `STORE_IMPORTERS_ENFORCED` ist beides rot (Probe im Test). Das gilt auch, wenn der ganze Ordner `store-importers/` fehlt: Vorher stürzte der Test dabei ab und war so zufällig rot, seit TICKET-6 nennt er die Importe nur.
  - **Grenze der Namen:** `components/mcp-server/` und `components/diagrams/` haben heute keine Liste. Zieht ein gelisteter Importeur in einen Ordner ohne Liste, verlangt der Test eine nach dem Ordner benannte, also einen neuen Namen in `app-frame.mjs`.
- 2026-12-25, TICKET-11 behoben: Bei einem Umzug in einen Ordner ohne Liste verlangte eine Prüfung die neue Liste, die andere verbot sie und riet, Importe zu lösen. Die Meldung sagt jetzt auch, wohin der neue Name gehört und dass er eine Entscheidung braucht; `docs/architecture.md` ebenso.
- 2026-12-25, Kriterien belegt auf `68afc9ecd` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51795536321 „Entwurf grün“), vom Review bestätigt, und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; der Lauf fährt nur das Betroffene unter Linux. `Entwurf grün` gibt keinen Merge frei.
- 2026-12-25, `main` mit #351 gemergt: Acht weitere neue Importe werden nur gemeldet und stehen nicht auf den Listen: `use-steered-views` → `plugin-register`, `view-history`, `view-open`, `view`; `stores/agent-steering` → `dialogs`, `drag`, `overlays`, `view`. Stand: 513 Importe, 498 Zeilen, 15 gemeldet. Keine Zeile ist verwaist.
- 2026-12-25, `main` mit #79 gemergt: 19 weitere neue Importe werden nur gemeldet und stehen nicht auf den Listen: `WhiteboardHost` → `environment`, `plugin-slots`; `WhiteboardGroupDialog` → `dialogs`; `WhiteboardTemplates` und `WhiteboardsOverview` → je `drawer`, `sidebar`; `use-library-boards` → `environment`; `use-new-whiteboard` → `drawer`, `view`; `use-whiteboard-navigation` → `view`; `use-whiteboard-sync` → `leave-guards`; `use-whiteboard-templates` → `dialogs`; `use-whiteboard-to-editor` → `environment`, `plugin-slots`; `use-whiteboard-transfer` → `notices`; `stores/canvas-documents` → `environment`; `stores/whiteboard-create` und `stores/whiteboard-library` → je `notices`. Stand: 532 Importe, 498 Zeilen, 34 gemeldet. Keine Zeile ist verwaist.
  - **Ohne Liste:** `components/whiteboards/` hat keinen Namen unter `store-importers/`, wie `mcp-server` und `diagrams`.
- 2026-12-25, `main` mit #284 und #336 gemergt: Sieben weitere neue Importe werden nur gemeldet und stehen nicht auf den Listen: `workflow/WorkflowView`, `workflow/releases/BacklogViewSwitch` und `workflow/releases/ReleasesView` → `view`; `stores/releases`, `stores/release-edits` und `stores/release-planning` → `environment`; `azure-devops/AzureBacklog` → `view-tabs`. Stand: 539 Importe, 498 Zeilen, 41 gemeldet. `components/azure-devops/` hat wie `whiteboards` keinen Namen unter `store-importers/`.
- 2026-12-25, Entscheidung 127: Die nur gemeldeten Importe aus `main` kommen in Ticket 25 einmalig auf die Listen. Nach dem Abgleich vom 25.12.2026 kommen mit #284 sechs dazu (drei in `view`, drei in `environment`) und mit #336 `AzureBacklog.vue` → `view-tabs`; das ist gerechnet, nicht gemessen.
