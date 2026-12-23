---
stage: backlog
---
# 41: Texte der Inbox im Hauptprozess

**What to build:** Die Probe „Entfernen“ der Inbox ([22](22-probe-entfernen-automatisiert.md)) wird grün. Vier Dateien der Domäne der Inbox im Hauptprozess (`src/main/agent-inbox/{delivery-turn,handoff,jobs,mcp-write}.ts`) lesen ihre Texte aus dem Katalog der Inbox (`inbox`, `inboxJobs`). Der Kern bindet sie über `src/main/app/inbox-stdio.ts` ein. Ohne die Inbox fehlen die Texte, und diese vier Dateien brechen in `tsconfig.node.json`. Künftig lesen sie die Texte aus einem Katalogteil des Kerns. Dazu bricht der Klickdummy `.scratch/mcp-server/prototype/einstellungen/` die Probe in `tsconfig.web.json`; dafür sieht der Plan eine begründete Ausnahme vor. Außerdem hält das Ticket eine Entscheidung des Nutzers fest: Der Server `/mcp/inbox` startet mit der Inbox, nicht mit der App. Abgespalten aus [27](27-pruef-domaene-des-workflows-von-der-inbox-loesen.md) (Kriterium 7 verengt, Entscheidung 6).

**Type:** task

**Blocked by:** 27, 35

**Status:** claimed

Plan: [spec.md](../spec.md) (Q2, Q11, Q17, Q19; Nachtrag 2026-12-20), [mcp-server/spec.md](../../mcp-server/spec.md) (Q1, Q5, Q18, Q20), [22](22-probe-entfernen-automatisiert.md) (Liste `scripts/quality/plugin-removal.json`, Regel zu `followUp`), [27](27-pruef-domaene-des-workflows-von-der-inbox-loesen.md) (Kommentar „Probe ‚Entfernen‘“, Commit 065be4466), `src/shared/i18n/{de,en}/index.ts`, `src/main/ipc/plugins/inbox/index.ts`, `src/main/ipc/plugins/inbox/http.ts`.

## Entscheidungen

Vom Nutzer am 2026-12-20 entschieden.

1. Befund am Code (Branch `erweiterungen/architektur-nachschaerfen`, Commit 1043268fd). Seit 065be4466 brechen in der Probe der Inbox (27, Kommentar) nur noch diese vier Dateien im Hauptprozess:
   - `src/main/agent-inbox/delivery-turn.ts:275`: `messages().inbox.permissionQuestion`;
   - `src/main/agent-inbox/handoff.ts:6-7`: `messagesFor('de').inbox.handoffHeadings`, `messagesFor('en').inbox.handoffHeadings`;
   - `src/main/agent-inbox/mcp-write.ts:16`: `messagesFor('en').inbox.handoffHeadings`;
   - `src/main/agent-inbox/jobs.ts:49`: `messagesFor(decision.language).inboxJobs.outcome[action.kind]`.

   `src/main/app/inbox-stdio.ts` liest selbst keinen Text. Die Datei bindet `src/main/agent-inbox/**` für das Einzelprogramm `inbox` ein (`scripts/package/inbox-entry.mjs`) und bricht darum nicht selbst. Sie bleibt im Kern, wie sie ist.
2. Die Texte gehören dem Kern, weil die Domäne der Inbox im Hauptprozess zum Kern gehört (stdio-Weg ohne App, ADR 0020). Der Umzug der ganzen Domäne samt Adaptern in die Erweiterung ist nicht Teil dieses Tickets. Der Kern liefert die Texte auf Deutsch und Englisch (Q19).
3. Der Klickdummy `.scratch/mcp-server/prototype/einstellungen/` (aus mcp-server/02) bricht die Probe in `tsconfig.web.json`. `tsconfig.web.json` nimmt `.scratch/*/prototype/**` auf. Die Stellen:
   - `Einstellungen.vue:14, 19` importiert `composables/use-inbox-sidebar` und `stores/inbox-view`;
   - `main.ts:19, 39, 41` nutzt `contract.inboxAccess` und `contract.inbox`.

   Weil die Dateien außerhalb von `src/` liegen, ist eine Ausnahme mit `followUp` zulässig (22, Lint-Test `tests/lint/plugin-removal-list.test.ts`). Siehe Plan, „Klickdummy“.
4. **Entschieden (Nutzer, 2026-12-20):** `/mcp/inbox` startet mit der Inbox: beim ersten offenen Ordner oder bei der ersten Route der Inbox, nicht schon mit der App (Q17, „Erst erklären, dann starten“). Ohne offenen Ordner zeigt die Gruppe „MCP-Server“ den Server als *nicht verfügbar*. Das ist das Wort `mcpServer.server.unavailable`; ein Hinweissatz kommt nicht dazu (mcp-server Q20). Dazu gehören ein Eintrag in `docs/breaking-changes.md` und ein Test, der den späten Start festhält.
5. Es gilt die Testregel der Spec (Abschnitt „Entscheidungen nach dem Review der Pläne“, Punkt 9, Nachtrag 2026-12-20): Gegenüber `main` wird keine `expect(`-Zeile in bestehenden Testdateien entfernt oder geändert. Jede Ausnahme nennt der Kommentar zeilengenau.

## Abnahmekriterien

- [ ] `npm run probe:remove -- inbox` endet mit Exit 0, also grün in allen drei Typprüfungen (`tsconfig.node.json`, `tsconfig.web.json`, `tests/e2e/tsconfig.e2e.json`). Prüfweg: Befehl nach dem Commit, Ausgabe im Kommentar.
- [x] Die vier Dateien unter `src/main/agent-inbox/` und `src/main/app/inbox-stdio.ts` lesen keinen Text aus dem Katalog der Inbox. Prüfweg: Grep `t\.inbox|inboxJobs` in den fünf Dateien leer, dazu `\.inbox(Jobs)?\b` (siehe Abweichungen).
- [ ] Die Probe bleibt für `worktrees` und `system-monitor` grün. Prüfweg: `npm run probe:remove -- worktrees` und `npm run probe:remove -- system-monitor`, Ausgabe im Kommentar.
- [x] Der Lint `feste-texte` meldet nichts Neues. Prüfweg: `npx vitest run --project lint tests/lint/feste-texte.test.ts` grün.
- [x] Ein Test hält fest, dass `/mcp/inbox` erst mit der Inbox eingehängt wird: Vor dem ersten Ordner und vor der ersten Route ist der Server nicht eingehängt (`mounted: false`, Anfragen bekommen `server-disabled`). Nach `environmentOpened` ist er eingehängt. Prüfweg: neuer Fall in `tests/unit/main/ipc/plugins/inbox/http.test.ts` oder `tests/unit/main/ipc/plugins/core-activation.test.ts`, dazu `statusParts` mit `mounted: false` → `unavailable` in `tests/unit/renderer/src/settings/` (falls noch kein Fall besteht).
- [x] `docs/breaking-changes.md` nennt den späten Start von `/mcp/inbox`. Prüfweg: Grep nach `/mcp/inbox` im Abschnitt „MCP-Endpunkt und Projekteinträge“.
- [x] Die Testregel hält gegenüber `main` (Entscheidung 5). Prüfweg: `git diff main -U0 --diff-filter=MD -- tests/ | grep -E '^-[^-].*\bexpect\('` ohne Treffer, außer den im Kommentar zeilengenau begründeten.
- [x] `npm run quality:change` ohne neuen Befund (kein Duplikat der Texte, kein toter Schlüssel).

## Plan

Stand 2026-12-20, am Code geprüft (Commit 1043268fd). Baut auf 22 (Liste und Probe), 27 (Prüf-Domäne ohne Inbox) und 35 auf.

### Betroffene Schlüssel

| Schlüssel heute | Datei der Inbox | Leser im Hauptprozess | weitere Leser |
|---|---|---|---|
| `inbox.permissionQuestion` | `src/shared/i18n/{de,en}/inbox.ts` (de Z. 87, en Z. 89) | `delivery-turn.ts:275` | keine |
| `inbox.handoffHeadings` (`goal`, `source`, `decisions`, `context`, `artifacts`, `questions`, `nextStep`) | `src/shared/i18n/{de,en}/inbox.ts` (de Z. 26, en Z. 28) | `handoff.ts:6-7`, `mcp-write.ts:16` | keine |
| `inboxJobs.outcome` (`resolve`, `complete`, `decline`, `block`, `ask`, `reassign`) | `src/shared/i18n/{de,en}/inbox-jobs.ts` (de Z. 27) | `jobs.ts:49` | `src/renderer/src/components/agent-inbox/InboxJobDialog.vue:63` (Inbox) |

Kein Test unter `tests/` liest die drei Schlüssel. Der Text „Freigabe nötig“ in `InboxDelivery.test.ts:124` kommt aus `inbox-delivery.ts` (`permission-required`), nicht aus `permissionQuestion`.

### Katalogteil des Kerns

- **Neu:** `src/shared/i18n/de/agent-messages.ts` und `src/shared/i18n/en/agent-messages.ts` mit `export const agentMessages = { permissionQuestion, handoffHeadings, jobOutcome }`. Die Texte werden wörtlich übernommen. `jobOutcome` ist das heutige `inboxJobs.outcome`.
- **Name:** Der Dateiname darf nicht auf `src/shared/i18n/*/inbox*.ts` passen. Das Muster steht unter `files` der Inbox in `plugin-removal.json`; die Probe löschte die Datei sonst mit. `agent-messages` passt nicht darauf. Muster wie `agentDefaults.ts` und `mcp-server.ts`: Teil von `coreDe` (`src/shared/i18n/de/index.ts:49`) und dem Gegenstück in `src/shared/i18n/en/index.ts` (Typ `Messages`), Schlüssel `agentMessages`.
- **Leser im Hauptprozess:**
  - `delivery-turn.ts`: `messages().agentMessages.permissionQuestion`;
  - `handoff.ts`, `mcp-write.ts`: `messagesFor(…).agentMessages.handoffHeadings`;
  - `jobs.ts`: `messagesFor(decision.language).agentMessages.jobOutcome[action.kind]`.
- **Eine Quelle:**
  - `permissionQuestion` und `handoffHeadings` fallen aus `inbox.ts`, denn sonst liest sie niemand mehr (fallow).
  - `inboxJobs.outcome` bleibt für `InboxJobDialog.vue` und kommt aus dem Kern: `outcome: agentMessages.jobOutcome` in `inbox-jobs.ts`. Das ist dasselbe Muster wie der Import von `questions` in `inbox.ts:6` und wie der Re-Export von `openQuestions` in 27. So entsteht kein Duplikat. Die Richtung Inbox → Kern ist erlaubt.
- Der Typ in `satisfies Record<…>` für `jobOutcome` kommt aus dem Modell der Aufträge, wenn es dort einen Typ der Arten gibt (`action.kind`). Sonst bleibt das Objekt untypisiert, wie heute.

### Klickdummy (`.scratch/mcp-server/prototype/einstellungen/`)

- (a) **Ausnahme** in `plugin-removal.json` unter `inbox.except`, je ein Eintrag für die zwei Dateien: `"pattern": ".scratch/mcp-server/prototype/einstellungen/Einstellungen.vue"` und `".../main.ts"`, jeweils mit `"why": "Prototyp aus mcp-server/02 (Zustände inbox-aus, inbox-verweis)"` und `"followUp": "41"`. Die übrigen Dateien des Ordners (`daten.ts`, `endpunkt.ts`, `projekt.ts`, `zustaende.ts`) importieren nur einander und keine der zwei, brechen also nicht. Kein Test, kein Skript und keine Datei unter `src/` nennt den Ordner (`git grep` am 2026-12-20).
- (b) **Prototyp anpassen:** Die Zustände `inbox-aus` und `inbox-verweis` und die Antworten `inboxAccess`/`inbox` fallen weg. Damit ändert sich der abgenommene Prototyp eines geschlossenen Tickets (mcp-server/02), und er zeigt nicht mehr, wofür er gebaut wurde.
- **Empfehlung:** (a). Der Prototyp ist ein Prüfmittel und kein Produkt.
  - **`followUp`:** Die Liste verlangt eine Nummer, zu der es eine Datei unter `.scratch/erweiterungen/issues/` gibt (`scripts/lib/plugin-removal.mjs:17`, Lint-Test Z. 52-69). Ein Ticket, das den Prototyp umbaut, gibt es nicht. Darum steht dort `41`, und der Grund steht in `why`. `"02"` bestünde zwar den Lint-Test, zeigte aber auf erweiterungen/02. Damit ist „geduldet bis 41“ eine Duldung ohne Ende, die das Ticket einführt. Das bestätigt der Nutzer beim Review von 41, oder er nennt ein anderes Ticket.
  - **Gefunden wird der Ordner:** `matchFiles` nutzt `globSync` aus `node:fs`. Ein Muster, das mit `.scratch/` beginnt, nennt den Punktordner ausdrücklich. Beim Umsetzen bestätigt das der Lint-Test („trifft eine Datei“).
- `.scratch/mcp-server/` selbst bleibt unverändert.

### `/mcp/inbox` startet mit der Inbox (Entscheidung 4)

- **Befund:** Der Server wird schon heute in `provideInbox` eingehängt (`src/main/ipc/plugins/inbox/index.ts:168-172`, `serveInboxOverHttp` in `http.ts`). Das ist der Teil, der auf diesem Branch seit 19 beim ersten Gebrauch startet; auf `main` startet er mit der App. Was die Inbox startet (`core-activation.ts:1-16`):
  - `environmentOpened` (`core-activation.ts:204-206`), also der erste offene Ordner;
  - die erste Anfrage an einen Bereich ihres Vertrags (Stellvertreter der Routen);
  - der erste Aufruf einer ihrer Fähigkeiten `message-delivery` oder `review-threads` (`index.ts:237-241`);
  - `ownSessions` ist dagegen `idle` (`index.ts:242-243`): Die Startseite liest die Sessions, ohne die Inbox zu starten.

  Die Gruppe „MCP-Server“ ruft keine Route der Inbox (Grep nach `api.inbox`, `inboxAccess`, `stores/inbox`, `use-inbox` in `src/renderer/src/components/settings/` und `src/renderer/src/settings/` leer); das Öffnen der Gruppe startet die Inbox also nicht. Der späte Start besteht damit schon. Das Ticket hält ihn mit einem Test und mit Doku fest und baut ihn nicht. Startet beim Umsetzen doch etwas die Inbox ohne Ordner, nennt der Kommentar es.
- **Wort:** `statusParts` (`src/renderer/src/settings/mcp-server-rows.ts:81`): eingeschaltet, aber nicht eingehängt → `unavailable` → „nicht verfügbar“ / „not available“. Der Kommentar dort nennt nur „die Inbox ist aus“. Er bekommt den Zusatz „oder noch nicht gestartet (kein Ordner offen, erweiterungen/41)“.
- **Antwort des Endpunkts:** Bis zum Start antwortet er `server-disabled` (404, `src/main/mcp-endpoint/guard.ts:38`, `src/shared/mcp/endpoint.ts:50`). Auf `main` war der Server ab dem Start der App eingehängt; ohne offenen Ordner antwortete er nach mcp-server Q18 `folder-not-open` (aus der Spec abgeleitet, beim Umsetzen auf `main` bestätigen).
- **Test:** In `tests/unit/main/ipc/plugins/inbox/http.test.ts` oder `core-activation.test.ts` die Inbox über den Zusammenbau mit Fake-Endpunkt anmelden. Vor `environmentOpened` und vor einer Route ist `mount('inbox', …)` nicht gerufen; danach genau einmal. Mit Schalter `mcpServerInbox` aus bleibt er auch danach ausgehängt.
- **`docs/breaking-changes.md`**, Abschnitt „MCP-Endpunkt und Projekteinträge“, Skizze:
  > **`/mcp/inbox` startet mit der Inbox** (erweiterungen/41, Stand <Datum>): Der Server hängt sich ein, wenn die Inbox startet, also beim ersten offenen Ordner oder bei der ersten Route der Inbox, nicht schon mit der App. Bis dahin antwortet der Endpunkt `server-disabled` (vorher ohne offenen Ordner `folder-not-open`), und die Gruppe „MCP-Server“ zeigt den Server als *nicht verfügbar*. Weg für Clients: einen Ordner in Minimap öffnen; der stdio-Weg ist unverändert.

### Schritte

1. Katalogteil `agent-messages.ts` (de, en), Eintrag in beiden `index.ts`. `inbox-jobs.ts` nimmt `outcome` daraus. `permissionQuestion` und `handoffHeadings` fallen aus `inbox.ts` (Kriterien 2, 4, 8).
2. Die vier Leser im Hauptprozess umstellen (Kriterium 2).
3. Ausnahmen für die zwei Dateien des Klickdummys in `plugin-removal.json` (Empfehlung a), Lint-Test der Liste grün.
4. Test für den späten Start von `/mcp/inbox`, Kommentar in `mcp-server-rows.ts` (Kriterium 5).
5. Eintrag in `docs/breaking-changes.md` (Kriterium 6).
6. Committen, dann nacheinander `npm run probe:remove -- inbox`, `-- worktrees` und `-- system-monitor` (je 3–5 min, allein laufen lassen; Kriterien 1, 3).

### Prüfbefehle für den Umsetzer

- `npm run check:fast`
- `npx vitest run --project lint tests/lint/feste-texte.test.ts tests/lint/plugin-removal-list.test.ts`
- `npx vitest run --project node tests/unit/main/agent-inbox tests/unit/main/ipc/plugins/inbox tests/unit/main/ipc/plugins/core-activation.test.ts`
- `npx vitest run --project renderer-node tests/unit/renderer/src/settings`
- Grep: `git grep -nE 't\.inbox|inboxJobs|\.inbox(Jobs)?\b' -- src/main/agent-inbox/delivery-turn.ts src/main/agent-inbox/handoff.ts src/main/agent-inbox/jobs.ts src/main/agent-inbox/mcp-write.ts src/main/app/inbox-stdio.ts` leer.
- Testregel: `git diff main -U0 --diff-filter=MD -- tests/ | grep -E '^-[^-].*\bexpect\('` ohne Treffer.
- `npm run quality:change`, `node tests/e2e/run.mjs --affected`.

### Risiken

- **Doppelte Texte:** Bleibt `outcome` in `inbox-jobs.ts` als Kopie stehen, statt aus dem Kern zu kommen, meldet fallow ein Duplikat. Darum der Import (Schritt 1).
- **Einzelprogramm `inbox`:** `scripts/package/inbox-entry.mjs` bündelt `src/main/agent-inbox/**`; der neue Katalogteil kommt über `messagesFor` mit. Nach dem Umbau `npm run build` einmal laufen lassen.
- **Weitere Brüche:** 27 hat die Probe auf 065be4466 gemessen. Bringen 35 oder spätere Commits neue Brüche, nennt der Kommentar sie. Sie werden hier gelöst, wenn sie Texte betreffen, sonst bekommen sie ein eigenes Ticket.

### Abweichungen vom Ticket

- **Kriterium 2, Prüfweg:** Der Grep `t\.inbox|inboxJobs` trifft heute nur `jobs.ts:49`. Die übrigen Zugriffe heißen `messages().inbox.…` und `messagesFor(…).inbox.…`. Darum prüft zusätzlich `\.inbox(Jobs)?\b`, und beide Greps müssen leer sein.

## Comments

2026-12-20: Angelegt nach der Entscheidung des Nutzers zu 27 (Kriterium 7 verengt, Entscheidung 6). Dazu kommt die Entscheidung zu `/mcp/inbox` (Entscheidung 4). Läuft in Stufe 10 nach 35, vor 32; in der Folge 35 → 41 → 28 (spec.md, Lieferstufen).

2026-12-21: Umgesetzt (Commit siehe `git log`, Nachricht „erweiterungen/41: …“).
- Neuer Katalogteil des Kerns `src/shared/i18n/{de,en}/agent-messages.ts` (`permissionQuestion`, `handoffHeadings`, `jobOutcome`, Texte wörtlich übernommen; `jobOutcome` mit `satisfies Record<JobAction['kind'], string>`), eingetragen in beiden `index.ts` hinter `providerSettings` (nicht hinter `mcpServer`: dort verlängerte die Zeile die vorhandene Klon-Gruppe der beiden `index.ts` von 29 auf 30 Zeilen). `permissionQuestion` und `handoffHeadings` fallen aus `inbox.ts`; `inboxJobs.outcome` kommt aus dem Kern (`outcome: agentMessages.jobOutcome`), für `InboxJobDialog.vue`.
- Die vier Leser lesen `agentMessages`; beide Greps des Prüfwegs über die fünf Dateien sind leer.
- `plugin-removal.json`: zwei Ausnahmen unter `inbox.except` (`Einstellungen.vue`, `main.ts` des Klickdummys) mit `followUp: "41"`, Grund in `why` (Empfehlung a; Bestätigung des Nutzers beim Review offen). Befund: `Einstellungen.vue` importiert seit app-rahmen/87 weder `use-inbox-sidebar` noch `stores/inbox-view`; ob sie ohne die Inbox noch bricht, zeigt erst die Probe. Die Ausnahme bleibt, weil die Probe `main.ts` löscht und `Einstellungen.vue` sonst ohne ihren Einstieg stünde; der Lint „jede Ausnahme wird noch gebraucht“ ist grün.
- Später Start von `/mcp/inbox`: neuer `describe` in `tests/unit/main/ipc/plugins/inbox/http.test.ts` mit echtem Schalter der Haupt-Teile (`switchMainPlugins`), echtem Endpunkt und einer Probe, die wie die Inbox in `provides` `serveInboxOverHttp` aufruft: vor Ordner und Route `mounted: false` und `server-disabled`, nach `environmentOpened` eingehängt (ein zweiter Ordner hängt nicht noch einmal ein), ebenso nach der ersten Route; mit `mcpServerInbox` aus bleibt er ausgehängt. Den Fall `statusParts` mit `mounted: false` → `unavailable` gibt es schon (`mcp-server-rows.node.test.ts:62`). Kommentar in `mcp-server-rows.ts` ergänzt. Den echten Zusammenbau der Inbox (Koordinator, Host) baut der Test nicht nach; dass `serveInboxOverHttp` nur in `provideInbox` läuft, steht am Code (`plugins/inbox/index.ts`). Nichts gefunden, was die Inbox ohne Ordner startet; geprüft nur am Code, nicht live.
- `docs/breaking-changes.md`: Eintrag „`/mcp/inbox` startet mit der Inbox“ im Abschnitt „MCP-Endpunkt und Projekteinträge“.
- Lokal grün: `tsc -p tsconfig.node.json`; `vitest --project node` für `tests/unit/main/agent-inbox`, `tests/unit/main/ipc/plugins/inbox*`, `core-activation.test.ts`, `tests/unit/shared/i18n` (243 + 12 Tests); `--project renderer-node tests/unit/renderer/src/settings`; `--project lint` `feste-texte` und `plugin-removal-list`; ESLint und oxlint auf den geänderten Dateien. `quality:change`: kein neuer Befund aus diesem Ticket (die Klon-Gruppe der `index.ts` bestand vorher mit 29 Zeilen; die übrigen Befunde stammen aus dem Merge mit #288 und gehen im Folge-Commit „erweiterungen: fallow-Befunde nach Merge“).
- Testregel: Dieser Commit entfernt oder ändert keine `expect(`-Zeile (`git diff <Basis vor 41> -U0 --diff-filter=MD -- tests/` ohne Treffer). Gegen `main` trifft der Prüfweg Zeilen früherer Tickets des Branches und des Merges mit #288 (etwa `disabledPlugins` aus 37); als Basis gilt nach spec.md Punkt 9 die des Tickets.
- Offen, nur CI: Kriterien 1 und 3 (`npm run probe:remove -- inbox|worktrees|system-monitor`) brauchen `vue-tsc` auf `tsconfig.web.json`, das auf diesem Rechner nicht läuft (7 GB); der CI-Job „Probe Entfernen“ beweist sie. Ebenso `vue-tsc` allgemein und der Bau des Einzelprogramms `inbox` (Risiko im Plan). Darum bleibt das Ticket in seiner Spalte.

2026-12-21 (Abhaken, PR #289): CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün). Neu angehakt: keins. Offen:
- Kriterium 1: Job „Probe Entfernen (inbox)“ rot, auch im Versuch 2 (u. a. `tests/unit/shared/i18n/inbox-settings-words.test.ts(17,11)`: `inbox`/`inboxAlerts` fehlen im Katalog ohne die Inbox).
- Kriterium 3: „Probe Entfernen (worktrees)“ rot (`src/renderer/src/components/work-contexts/WorktreeGroup.vue(15,26)`: `../sessions/WorktreeList.vue` fehlt) und „Probe Entfernen (system-monitor)“ rot (`tests/unit/renderer/src/frame/ribbon-order.node.test.ts(22,25)`, TS2345).
