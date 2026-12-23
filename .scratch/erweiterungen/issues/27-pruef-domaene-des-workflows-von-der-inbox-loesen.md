---
stage: verify
---
# 27: Prüf-Domäne des Workflows von der Inbox lösen

**What to build:** Der Workflow bekommt ein eigenes Modell für die Gespräche der Prüfung eines Tickets (Rückgabe, Abnahme, Notizen, offene Fragen) und liest sie über die neue Fähigkeit `review-threads`, nicht über Typen und Funktionen der Inbox. Dieses Ticket baut Modell und Fähigkeit auf dem Mechanismus aus [26](26-faehigkeiten-statt-einzel-haken.md); `reviewInbox` fällt hier weg. Das Board ist fester Kern, die Inbox eine abschaltbare Erweiterung (Q11); heute hängt der Kern an ihr. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 5).

**Type:** task

**Blocked by:** 22, 26

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q2, Q11), [Architektur](../specs/architektur.md) §3 (Zeile „Verdrahtung in `compose.ts`“), `.fallowrc.main.jsonc:106`, `src/main/workflow/`, `src/shared/workflow/`, `src/shared/agent-inbox/`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code. Der Workflow importiert die Domäne der Inbox an mehr Stellen, als das Review nannte:
   - `src/main/workflow/review-threads.ts:6-8` (`review-thread`, `chat-writes`, `reviewLinks`, `InboxCoordinator`), `review-parts.ts:4` (`InboxCoordinator`, `InboxReadModel`), `quick-check.ts:7` (`openQuestions`);
   - `src/main/workflow/return-sources.ts` importiert nichts aus der Inbox direkt, nur über `./review-threads` und `./review-parts` (Zeile 17-18);
   - `src/shared/workflow/recheck.ts:1`, `return-history.ts:2-3`, `review-handoff.ts:5-6` (`thread`, `inboxMessage`, `InboxMessage`);
   - Renderer: `src/renderer/src/stores/review-chat.ts:3, 5`, `components/workflow/ReviewChatMessage.vue:4, 6, 9` (auch die Komponente `InboxMessageDeliveries.vue`), `components/workflow/ReviewWaiting.vue:5`;
   - `src/main/ipc/plugins/contributions.ts:17, 50, 57, 145`: `reviewInbox` im Behälter, gebaut aus Typen des Workflows, die Typen der Inbox enthalten;
   - fallow erlaubt es ausdrücklich: `{ "from": "workflow", "allow": ["agent-inbox", …] }` (`.fallowrc.main.jsonc:106`).
   Die Agenten-Vorgaben (`profile-presets` in `NewAgentOptions.vue:3`, `DefaultAgentChoice.vue:2`, `use-native-team.ts:11`) sind Auswahl von Agenten, keine Prüfung; sie löst 26 über `agent-directory`.
2. Das Modell gehört dem Workflow: `src/shared/workflow/review-thread.ts` (Gespräch, Nachricht, offene Frage, Verweis) mit Valibot-Schemas. Die Fähigkeit `review-threads` (Haupt und Renderer) entsteht hier in `src/shared/capabilities/` mit diesem Modell als Schnittstelle. Die Inbox bildet ihre `InboxMessage` darauf ab und bietet sie an. Der Workflow kennt keinen Anbieter.
3. Was zeigt der Workflow beim Lesen der Prüfung, wenn kein Anbieter läuft (Inbox aus)? **Entschieden (Nutzer, 2026-12-18):** (a) wie heute ohne Koordinator: Rückgabe und Abnahme ohne Gespräch, keine Fehlermeldung. Das ist das Verhalten, das Ticket 18 für den Fall ohne Beitrag festlegt. Verworfen: (b) ein Wort „Gespräche aus“ im Bereich der Prüfung; das wäre eine neue Oberfläche und gehört in ein eigenes Ticket.
4. Die Zustellung an `human:local` (`src/main/app/workflow-actors.ts:25-27`) zieht in 26 auf `message-delivery` um und ist nicht Teil dieses Tickets.
5. Wer darf `review-threads` anbieten? **Entschieden (Nutzer, 2026-12-18):** nur Kern-Erweiterungen, `OFFERED_BY: 'core'`, auch nach [35](35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md). 35 öffnet nur `message-delivery` für Nutzer. Die Haupt-Seite bleibt trotzdem ganz asynchron, damit eine spätere Öffnung nur die Zeile in `names.ts` ändert; die wäre eine eigene Entscheidung.
6. Kriterium 7 verlangte „`npm run probe:remove -- inbox` grün“. Die Probe bricht aber auch an Dateien, die nicht zur Prüf-Domäne gehören (Kommentar „Probe ‚Entfernen‘“ unten). **Entschieden (Nutzer, 2026-12-20):** Kriterium 7 verengt; die übrigen Brüche der Probe inbox (vier Dateien unter src/main/agent-inbox/ und zwei Dateien des Klickdummys .scratch/mcp-server/prototype/einstellungen/) löst Ticket 41.

## Abnahmekriterien

- [x] Kein Modul unter `src/main/workflow/`, `src/shared/workflow/`, `src/renderer/src/components/workflow/` und `src/renderer/src/stores/review-chat.ts` importiert aus `agent-inbox` (Haupt, shared oder Renderer). Prüfweg: Grep nach `agent-inbox` in diesen Pfaden ohne Treffer; ein Lint-Test unter `tests/lint/` hält das fest.
- [x] Die fallow-Regel für `workflow` erlaubt `agent-inbox` nicht mehr. Prüfweg: Grep nach `"from": "workflow"` in `.fallowrc.main.jsonc` zeigt kein `agent-inbox`; `npm run quality:change` ohne Befund.
- [x] `src/shared/workflow/review-thread.ts` erklärt das Modell der Gespräche der Prüfung mit Valibot-Schemas, und `src/shared/capabilities/review-threads.ts` erklärt die Fähigkeit damit als Schnittstelle. Prüfweg: Unit-Test `tests/unit/shared/workflow/review-thread.test.ts` mit Fixtures unter `fixtures/workflow/`; der Katalog-Test aus 26 kennt `review-threads`.
- [x] `MainContributions` hat kein `reviewInbox` mehr; der Workflow fragt `capabilities.get('review-threads')`. Prüfweg: Grep nach `reviewInbox` in `src/` ohne Treffer.
- [x] Die Inbox bietet `review-threads` an, und Rückgabe, schnelle Abnahme, Notizen und offene Fragen verhalten sich wie vorher. Prüfweg: die Tests unter `tests/unit/main/workflow/` und `tests/unit/shared/workflow/` grün. In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt. Prüfweg: `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/workflow tests/unit/shared/workflow tests/unit/renderer/src/components/workflow | grep -E '^-[^-].*\bexpect\('` ohne Treffer; zeilengenaue Ausnahme sind die `expect`-Zeilen des Falls mit `ReviewThreads.vue` aus `tests/unit/renderer/src/components/workflow/ReviewChat.test.ts`, der unverändert nach `tests/unit/renderer/src/components/agent-inbox/ReviewThreads.test.ts` zieht. `node tests/e2e/run.mjs --affected` grün.
- [x] Mit abgeschalteter Inbox gilt Entscheidung 3, ohne Ausnahme und ohne Neustart. Prüfweg: Unit-Test mit Fake ohne Anbieter in `tests/unit/main/workflow/return-sources.test.ts`.
- [x] Grep leer (die vier Muster) und keine Datei der Prüf-Domäne bricht in der Probe „Entfernen“ der Inbox ([22](22-probe-entfernen-automatisiert.md)) (verengt, Entscheidung 6). Prüfweg: Grep nach `agent-inbox/review-thread`, `agent-inbox/questions`, `agent-inbox/chat-writes` und `agent-inbox/model` unter den Ausnahmen in `scripts/quality/plugin-removal.json` ohne Treffer; in der Ausgabe von `npm run probe:remove -- inbox` keine Datei unter `src/main/workflow/`, `src/shared/workflow/`, `src/renderer/src/components/workflow/` und kein `src/renderer/src/stores/review-chat.ts`. Die übrigen Brüche der Probe löst [41](41-texte-der-inbox-im-hauptprozess.md).

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft. Baut auf 19, 22, 25 und 26 auf:
- 26: Katalog `src/shared/capabilities/` (`defineCapability`, `method`, `ImplOf`, `CapabilityResult`, `OFFERED_BY`), `createCapabilities` (Haupt, mit `standIn` als Start beim ersten Gebrauch aus 19) und Store `useCapabilitiesStore` (Renderer);
- 22: Liste `scripts/quality/plugin-removal.json` und `npm run probe:remove`.

### Befunde am Code, die den Plan tragen

- **Mehr als der Grep aus Entscheidung 1.** Eigene Dateien der Inbox ohne `agent-inbox` im Pfad hängen auch am Kern:
  - `useInboxStore` (`stores/inbox`) in `review-chat.ts:8`, `ReviewChat.vue:5`, `ReviewChatComposer.vue:4`, `ReviewChatMessage.vue:5` und `ReviewWaiting.vue:4`;
  - die Texte `t.inbox.owner` und `t.inbox.chatWrites` (Composer, Nachricht, Warten);
  - die Kanäle `api.inbox.reviewThread`, `reviewThreads`, `askReview` und `discardReview` (`src/shared/contract/inbox.ts:55-61`) in `review-chat.ts`;
  - `@tests/fakes/inbox-snapshot` in `tests/unit/shared/workflow/recheck.test.ts` und `review-handoff.test.ts`.
  Die Probe aus 22 fände sie alle. Der Plan löst sie mit, sonst ist Kriterium 7 nicht erfüllbar.
- **Senden und Verwerfen gehören der Inbox, nicht dem Workflow.** `createReviewThreads` (`src/main/workflow/review-threads.ts`) baut die Routen `askReview`/`discardReview` des Bereichs `inbox` (`routes/inbox.ts:138`) mit `reviewLinks` und `post` der Inbox. Der Workflow selbst liest nur: die Wurzel der Notizen (`notesRoot`, `routes/workflow.ts:153`), das Gespräch eines Tickets und seine Nachrichten (`captureChat` in `return-sources.ts:87`, `chatClear` in `quick-check.ts:37`).
- **Der Haupt-Teil liest schon heute asynchron.** `reviewRoot` gibt ein Promise (`resolveInboxRoot`, `inbox-root.ts:62`). Synchron ist nur `inbox.current(root)`, und beide Aufrufer sind `async`. 26 hat das vertauscht (Abweichungen).
- **Gespeicherte Daten:** `returnSnapshot.chat` (`return-history.ts:40`) speichert die Nachrichten als `inboxMessage`. `handoff.chat` (`review-handoff.ts:9`) und die Datei `reviewChatLinks` speichern Verweise mit UUID-Schema. Das neue Modell muss alle alten Stände lesen.
- **Ohne Koordinator heute** (Inbox aus oder ohne `host`), je Weg:
  - `notesRoot` gibt den Ordner des Fensters.
  - `captureChat` gibt `null`, die Rückgabe vermerkt `missing: ['chat']`.
  - `chatClear` bekommt `unavailable` und gibt `false`; die schnelle Abnahme ist dann nicht frei, und so bleibt es (Offen 2, entschieden a).
  - Scheitert die Zuordnung (Koordinator da, `reviewRoot` mit Grund): `notesRoot` ist `undefined`, `decideTicket` läuft ohne Wurzel.
  - Im Fenster: Antwortet ein Kanal `inbox.*` nicht oder mit `unavailable`, nimmt `review-chat` den Weg `failed`/`unavailable` (`review-chat.ts:42-45`, `52-55`). `ReviewChat.vue` zeigt dann `words.unavailable` mit „Erneut“, und der Composer ist gesperrt (`unavailable`). Was die Kanäle bei abgeschalteter Inbox genau tun, beim Umsetzen einmal im Fenster bestätigen (`npm run live`).

### Zuschnitt der Fähigkeit `review-threads` (Kriterien 2, 3, 4)

**Entscheidung sync/async (Auftrag aus 26):** Der Haupt-Teil ist ganz **asynchron** (`sync: false`). Das kostet nichts, weil alle Aufrufer schon `async` sind, und es hält den Weg über den Host (35) offen. Der Renderer-Teil hat **synchrone** Leser, wie `agent-directory` in 26, weil Store und Komponenten reaktiv lesen; dazu asynchrone Schreiber. `OFFERED_BY: 'core'` gilt auch nach 35 (Entscheidung 5); asynchron hält nur eine spätere, eigens zu entscheidende Öffnung ohne Umbau offen.

Haupt-Methoden, nur Daten des Workflow-Modells; Nachrichten gibt es nur je Gespräch, nicht als ganzer `InboxSnapshot`:
- `root({ context })` → `{ root, id }`. Gründe:
  - `none`: Der Anbieter führt für den Ordner keine Gespräche (Inbox ohne Koordinator); der Workflow verhält sich wie ohne Anbieter.
  - `unresolved`: Die Zuordnung scheitert (heute jeder Grund aus `resolveInboxRoot`); es gibt keine Wurzel, wie heute.
- `links({ id })` → `{ path, link: ReviewLink }[]`. Ist die Datei nicht lesbar: `unavailable`, wie heute `links === undefined`.
- `messages({ root, chatId })` → `ReviewMessage[] | null` (`null`: Das Gespräch fehlt im Stand, wie heute `?? null`).

Renderer-Methoden:
- Synchron (reaktiv über den Store der Inbox):
  - `chat({ chatId })` → `{ messages, participants } | null`;
  - `recipients({ participants? })` → `{ id, name }[]`, die fragbaren Agenten; der Filter nach `activation` und `provider` zieht aus `ReviewChatComposer.vue:14-20` in die Inbox;
  - `name({ participant })` → `string`, mit `t.inbox.owner` in der Inbox;
  - `state()` → `{ loaded, unavailable }`.
- Asynchron (über die bestehenden Kanäle `inbox.*`):
  - `list()` → `ReviewThread[]`;
  - `read({ path })` → `ReviewThread | null` (`missing` → `null`);
  - `ask(question)` → `{ id }`, Grund `refused` (jede Absage aus `ChatWriteResult`) oder `changed`;
  - `discard({ path, requestId })` → `true`, Grund `changed`.
- Komponente `deliveries` (Prop `message`), heute `InboxMessageDeliveries.vue`.

Die Kanäle `inbox.review-thread(s)`, `inbox.ask-review` und `inbox.discard-review` behalten ihre Namen. Kern-Erweiterungen behalten Kanäle (`docs/breaking-changes.md` §Erweiterungs-API, erweiterungen/03). Nur ihre Schemas kommen aus `shared/workflow/review-thread.ts`; auf dem Draht ändert sich nichts.

Verhalten danach, je Weg (Entscheidung 3, „wie heute“):

| Lage | `notesRoot` | Rückgabe (`captureChat`) | schnelle Abnahme (`chatClear`) | Fenster |
|---|---|---|---|---|
| kein Anbieter, Inbox aus | Ordner des Fensters | `null`, `missing: ['chat']` | `false` (Offen 2, wie heute) | `unavailable` wie heute, kein Wurf |
| Anbieter `root` → `none` | Ordner des Fensters | `null` | `false` | – |
| `root` → `unresolved` | `undefined` | `null` | `false` | – |
| `unavailable` (Start scheitert) | `undefined`, wie `unresolved` (Offen 1, entschieden a) | `null` | `false` | `unavailable` |
| Gespräch fehlt (`missing`) | Wurzel | `null` | `true` | leer |

### Dateien

Neu:
- `src/shared/workflow/review-thread.ts`: das Modell, gelesen mit Valibot:
  - Schemas `reviewId` (dieselbe UUID-Regel wie `inboxIdSchema`), `reviewReference`, `reviewEvent`, `reviewQuestion`, `reviewLink` (`threadId`, `chatId?`, `pending?`), `reviewMessage`, `reviewThread`, `reviewThreadQuery`, `reviewThreadsReply`, `reviewThreadReply`.
  - `reviewMessage` ist ein **`v.looseObject`** mit den Feldern, die der Workflow liest: `id`, `threadId`, `createdAt`, `from`, `to`, `kind`, `replyTo`, `correlationId`, `expectsResponse`, `questionAction`, `body`. Validatoren wie in `messageSchema`, Teilnehmer über `participantSchema` aus `shared/agent-profiles` (Kern).
    - Lose, nicht `v.object`: `v.object` wirft unbekannte Schlüssel aus der Ausgabe. `decode` (`main/workflow/return-history.ts:28`) liest den Verlauf und schreibt die geparste Ausgabe zurück (Z. 109), `prepare` (Z. 116) speichert die geparste Ausgabe. Mit `v.object` verlöre jede Rückgabe danach `fingerprint`, `isNew`, `question`, `references` und den Rest. Mit `looseObject` bleibt der gespeicherte Stand gleich.
  - Funktionen `projectReviewThread` (aus `agent-inbox/review-thread.ts`), `linkedThread` (aus `linked` in `main/workflow/review-threads.ts:33`), `openQuestions` (aus `agent-inbox/questions.ts:41`, generisch `<M extends ReviewMessage>`) und `REVIEW_OWNER = 'human:owner'`.
  - Etwa 120 Zeilen.
- `src/shared/capabilities/review-threads.ts`: `defineCapability({ name: 'review-threads', rule: 'one', main: {…}, renderer: {…, components: ['deliveries'] } })` wie oben.
- `src/main/ipc/plugins/inbox/review-threads.ts`: `inboxReviewThreads({ coordinator, model, data }): ImplOf<'review-threads', 'main'>`. Ohne Koordinator gibt `root` `none`. `messages` gibt die `InboxMessage[]` des Gesprächs unverändert, weil sie strukturell `ReviewMessage` sind. Zusammen mit `looseObject` bleibt der gespeicherte Stand der Rückgabe wie heute.
- `src/main/ipc/routes/inbox-review.ts`: `askReview`/`discardReview` aus `main/workflow/review-threads.ts` (mit `reviewLinks`, `post`, Warteschlange). Neben `inbox-access.ts` und `inbox-artifacts.ts` eine eigene Datei der Inbox.
- `src/renderer/src/composables/use-inbox-review-threads.ts`: `inboxReviewThreads: ImplOf<'review-threads', 'renderer'>`. Darin liegen `useInboxStore`, `nameOf`, `api.inbox.*` und `InboxMessageDeliveries`; der Store wird in jeder Methode geholt.
- Kein Abbild von `InboxMessage` auf `ReviewMessage` nötig. Dass beide nicht auseinanderlaufen, prüft ein Typtest in einem Test der Inbox (siehe Tests), nicht im Kern.
- `tests/lint/workflow-ohne-inbox.test.ts`, `tests/fakes/review-threads.ts`, `fixtures/workflow/review-thread/*.json`, Tests siehe unten.

Geändert:
- **shared**:
  - `src/shared/capabilities/names.ts`: `'review-threads'`, `OFFERED_BY: 'core'`.
  - `src/shared/capabilities/index.ts`: Eintrag im Katalog.
  - `src/shared/plugins/inbox/index.ts`: `capabilities: ['message-delivery', 'agent-directory', 'review-threads']`.
  - `src/shared/workflow/return-history.ts:40`: `chat` aus `reviewThread.entries` und `v.nullable(v.array(reviewMessage))`.
  - `src/shared/workflow/review-handoff.ts`: `reviewReference` und `ReviewMessage`.
  - `src/shared/workflow/recheck.ts`: `ReviewMessage` und `REVIEW_OWNER`.
  - Die Inbox liest künftig aus dem Kern (Richtung shared/agent-inbox → shared/workflow wie heute schon):
    - `src/shared/agent-inbox/questions.ts`: `openQuestions` wird Re-Export aus dem Modell, `INBOX_OWNER = REVIEW_OWNER`. So entsteht kein Duplikat für fallow.
    - `src/shared/contract/inbox.ts`: Schemas aus `shared/workflow/review-thread`.
- **Gelöscht:** `src/shared/agent-inbox/review-thread.ts`. Seine Leser (`main/agent-inbox/review-links.ts`, `contract/inbox.ts`, Tests) importieren aus dem Modell. `review-links.ts` baut sein `link` als `v.object({ ...reviewLink.entries, last })`.
- **Haupt**:
  - `src/main/workflow/review-parts.ts`:
    - `ReturnSources.inbox` und `ReviewParts.inboxCoordinator` fallen, kein Import aus `../agent-inbox`.
    - Neu ist `reviewThreads?: () => ImplOf<'review-threads', 'main'> | undefined`, bei jeder Frage neu gelesen (Q11, ohne Neustart).
  - `src/main/workflow/review-threads.ts`:
    - `reviewBinding(sender, registry, threads)` fragt `threads.root` und behält die Prüfung „Fenster noch dasselbe“. Das Ergebnis ist `{ root, id } | 'none' | undefined`.
    - `createReviewThreads(registry, data, threads)` behält nur die Leser `reviewThreads` und `reviewThread`: Journal des Workflows plus `links` plus `linkedThread`. Die Logik bleibt also an einer Stelle, und die Inbox nutzt dieselben Leser für ihre Kanäle.
    - Etwa 70 Zeilen.
  - `src/main/workflow/return-sources.ts` (`captureChat`) und `quick-check.ts` (`chatClear`): Nachrichten über `threads.messages`, `openQuestions` aus dem Modell.
  - `src/main/workflow/index.ts`: Exporte wie bisher, dazu der Typ `ReviewThreadsMain`.
  - `src/main/ipc/routes/workflow.ts:153`: `notesRoot` ohne Anbieter oder mit `none` gibt den Ordner des Fensters, sonst `binding?.root`.
  - `src/main/ipc/routes/inbox.ts:138`: `...createReviewThreads(registry, appData, impl)` und `...inboxReviewRoutes(…)`. `impl` ist dasselbe `inboxReviewThreads`, das die Inbox anbietet.
  - `src/main/ipc/routes/all.ts:368-380`: `inbox: {…}` und der Getter `inboxCoordinator` fallen, dazu `reviewThreads: () => parts.capabilities?.get('review-threads')`. `RouteDependencies.contributions` ohne `reviewInbox` (−4 Zeilen).
  - `src/main/ipc/plugins/contributions.ts`: `reviewInbox`, der Typ `ReviewInbox`, der Import aus `../../workflow` und der Satz im Kopf fallen.
  - `src/main/ipc/plugins/inbox/index.ts:180-185`: `reviewInbox` fällt. Neu ist `capabilities: { …, 'review-threads': ({ provided }) => inboxReviewThreads({ coordinator: provided.inboxCoordinator, model: provided.inbox, data: parts.data }) }`.
  - `.fallowrc.main.jsonc:106`: `workflow` ohne `agent-inbox`; der Kommentar darüber nennt die Fähigkeit.
- **Renderer**:
  - `src/renderer/src/stores/review-chat.ts`:
    - liest über `useCapabilitiesStore().get('review-threads')`, kein `useInboxStore` und kein `api.inbox`;
    - ohne Anbieter oder bei `unavailable` setzt er `failed` bzw. `unavailable` wie heute, ohne Wurf;
    - `waiting` nutzt `openQuestions` und `REVIEW_OWNER` aus dem Modell.
  - `components/workflow/ReviewChat.vue`: `state()` statt `inbox.unavailable`/`loaded`.
  - `ReviewChatComposer.vue`: `recipients()`, Beschriftungen aus dem Kern.
  - `ReviewChatMessage.vue`: `name()`, `ReviewMessage`, `<component :is="deliveries">`, ohne Anbieter keine.
  - `ReviewWaiting.vue`: `name()`.
  - `composables/use-recheck.ts`: nur Typen.
  - `src/renderer/src/plugins/inbox/index.ts`: `capabilities: { …, 'review-threads': inboxReviewThreads }`.
  - `components/agent-inbox/InboxMessageDeliveries.vue`: Prop `message: Pick<InboxMessage, 'id'>`, falls sie nur `id` liest; sonst `ReviewMessage`.
- **Katalog** `src/shared/i18n/{de,en}/workflow*.ts` (Abschnitt `reviewChat`): `recipient`, `draft`, `send`, übernommen aus `inbox.chatWrites`. Die Schlüssel dort bleiben, solange der Composer der Inbox sie liest (fallow meldet sonst).
- **Erzeugt:** `packages/extension-api/types/**`, weil `names.ts` im Paket steht (26, Schritt 9).

### Schritte

1. **Modell** `shared/workflow/review-thread.ts` mit den Funktionen. Fixtures alter Stände; Unit-Test (Kriterium 3, Teil 1).
2. **Leser umhängen in shared**: `return-history`, `review-handoff`, `recheck`, `questions` (Re-Export), `contract/inbox`, `review-links`; `agent-inbox/review-thread.ts` löschen (Kriterien 1, 7).
3. **Fähigkeit** `shared/capabilities/review-threads.ts`, Name in `names.ts` und `index.ts`; Katalog-Test (Kriterium 3, Teil 2).
4. **Haupt, Anbieter**: `inboxReviewThreads` (Haupt), Daten `capabilities`, `inbox/index.ts`; `askReview`/`discardReview` nach `routes/inbox-review.ts` (Kriterium 5).
5. **Haupt, Workflow**: `review-parts`, `review-threads`, `return-sources`, `quick-check`, `routes/workflow.ts`, `all.ts`; `reviewInbox` aus `contributions.ts`; fallow-Regel (Kriterien 1, 2, 4, 6).
6. **Renderer**: Anbieter `use-inbox-review-threads.ts` und Eintrag im Teil; Store `review-chat` und die vier Komponenten; Katalog de/en (Kriterien 1, 5, 6).
7. **Lint-Test** `workflow-ohne-inbox` (Kriterium 1).
8. **Tests umstellen**: Einrichtung über `tests/fakes/review-threads.ts`; `recheck`/`review-handoff` auf `message`/`uid` aus dem Fake des Workflows. Nur Zeilen der Einrichtung, keine `expect`-Zeile (Kriterium 5).
9. **Typenpaket neu schreiben:** `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.
10. **Probe** in `scripts/quality/plugin-removal.json` (22), Kriterium 7:
    - Die vier Ausnahmen `agent-inbox/review-thread`, `questions`, `chat-writes` und `model` streichen.
    - Die neuen Dateien der Inbox außerhalb ihrer drei Ordner müssen `files` treffen, sonst lehnt der Lint-Test der Liste ab: `src/main/ipc/routes/inbox-review.ts`, `src/renderer/src/composables/use-inbox-review-threads.ts` und `tests/unit/renderer/src/components/agent-inbox/ReviewThreads.test.ts`.
    - Committen, dann `npm run probe:remove -- inbox`.
11. **Doku**, siehe unten.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/workflow/review-thread.test.ts` (neu) | node | Kriterium 3. Fixtures aus `fixtures/workflow/review-thread/`: `rueckgabe-chat-alt.json` (gespeicherter `chat` von heute mit voller `InboxMessage`, `fingerprint`, `isNew`) liest `returnSnapshot`, und die Ausgabe ist **gleich der Eingabe** (`toEqual`, kein Feld fällt weg). Ebenso: `uebergabe-verweis.json` liest `handoff`, `verweise-alt.json` (Eintrag aus `reviewChatLinks` mit `last`) `reviewLink`. Ungültige Teile fallen ab. Dazu `openQuestions` (offen, beantwortet, weitergeleitet, verworfen), `linkedThread` und `projectReviewThread`. |
| `tests/unit/main/agent-inbox/review-links.test.ts` (bestehend, sonst neu) | node | Typtest, Datei der Inbox: `InboxMessage` ist `ReviewMessage` zuweisbar, und `link` der Verweise erweitert `reviewLink`. |
| `tests/unit/shared/capabilities/catalog.test.ts` (26) | node | Kennt `review-threads`: Seite `main` und `renderer`, Regel `one`, `OFFERED_BY: 'core'`, Haupt-Methoden alle `sync: false`. |
| `tests/unit/main/workflow/return-sources.test.ts` | node | Kriterium 6, neue Fälle: (1) Ohne Anbieter gibt `sources` `chat: null` und `missing` enthält `chat`, ohne Wurf. (2) `get` liefert erst einen Fake und danach `undefined` (abgeschaltet): Der zweite Aufruf verhält sich wie (1), ohne Neustart. (3) `root` mit `unavailable` und (4) Gespräch `missing` getrennt. Bestehende Fälle: nur `inbox: { current }` → `reviewThreads` in der Einrichtung (Z. 73, 123). |
| `tests/unit/main/ipc/routes/decide.test.ts`, `quick-accept.test.ts`, `decide.recovery.test.ts` | node | Einrichtung über `fakeReviewThreads` statt `inboxCoordinator`, `inbox.current` und `reviewLinks`; keine `expect`-Zeile. |
| `tests/unit/main/ipc/routes/review-inbox.test.ts` | node | Importe auf das Modell und `routes/inbox-review.ts`; die Fälle laufen über den echten Koordinator wie heute. |
| `tests/unit/main/ipc/plugins/inbox.test.ts` | node | Die Inbox bietet `review-threads`: `root` mit Koordinator gibt `{ root, id }`, ohne gibt er `none`; `messages` eines Gesprächs; `links`. |
| `tests/unit/main/ipc/plugins/contributions.test.ts` | node | Der Fall `reviewInbox` (Z. 72-81) fällt; ein Fall „abgeschaltet → `get('review-threads')` `undefined`“ kommt in `capabilities.test.ts` (26). |
| `tests/unit/renderer/src/stores/review-chat.node.test.ts` (neu) | renderer-node | Mit Probe-Anbieter: `list`, `refresh`, `send`, `discard`, `waiting`. Ohne Anbieter `failed` bzw. `unavailable`, ohne Wurf. Anbieter fällt weg, dann ist der Store ohne Neustart `unavailable`. |
| `tests/unit/renderer/src/components/workflow/ReviewChat.test.ts` | dom | `expect`-Zeilen unverändert. Die Einrichtung meldet einen Probe-Anbieter aus `tests/fakes/review-threads.ts` an, nicht den Teil der Inbox. Der Fall mit `ReviewThreads.vue` (Import Z. 11, Komponente der Inbox) zieht nach `tests/unit/renderer/src/components/agent-inbox/ReviewThreads.test.ts`. |
| `tests/unit/renderer/src/plugins/capabilities.node.test.ts` (26) | renderer-node | Die Inbox liefert `review-threads`; abgeschaltet `undefined`. |
| `tests/unit/shared/workflow/recheck.test.ts`, `review-handoff.test.ts` | node | Nur die Import-Zeile: `message`/`uid` aus `@tests/fakes/review-threads` statt `inbox-snapshot`. |
| `tests/lint/workflow-ohne-inbox.test.ts` (neu) | lint | Kriterium 1. Keine Datei unter `src/main/workflow/`, `src/shared/workflow/`, `src/renderer/src/components/workflow/` und `src/renderer/src/stores/review-chat.ts` importiert einen Pfad mit `agent-inbox`, `stores/inbox` oder `plugins/inbox`, und keine nennt `api.inbox` oder `t.inbox`/`t.value.inbox`. Je Regel eine Probe, die anschlägt (Muster wie `proben.ts`). |
| `tests/lint/feste-texte.test.ts`, `typenpaket.test.ts`, `zone-der-erweiterungen.test.ts`, `ergebnisformen.test.ts` | lint | grün |

`tests/fakes/review-threads.ts` (neu) enthält:
- `fakeReviewThreads({ root, id, links, messages, reason? })`: Haupt-Umsetzung im Speicher;
- `message(n, patch)` und `uid(n)`: Bauer im Modell des Workflows, damit Tests des Kerns nicht am Fake der Inbox hängen (Probe aus 22). Sie heißen wie in `inbox-snapshot.ts` und liefern dieselben Werte; so ändert sich in `recheck.test.ts` und `review-handoff.test.ts` nur die Import-Zeile, keine `expect`-Zeile;
- einen Probe-Anbieter für die Renderer-Seite (Store und `ReviewChat.test.ts`).

### Prüfbefehle für den Umsetzer

- Typprüfungen (Flags wie `npm run typecheck`):
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- `npx vitest run --project node tests/unit/shared/workflow tests/unit/shared/capabilities tests/unit/main/workflow tests/unit/main/ipc/plugins tests/unit/main/ipc/routes/review-inbox.test.ts tests/unit/main/ipc/routes/quick-accept.test.ts tests/unit/main/ipc/routes/decide.test.ts tests/unit/main/ipc/routes/inbox.test.ts`
- `npx vitest run --project node tests/unit/main/ipc/routes/decide.recovery.test.ts`: nicht in `ioSuites` (`vitest.config.ts:49`), also `node`.
- `npx vitest run --project renderer-node tests/unit/renderer/src/stores tests/unit/renderer/src/plugins`
- `npx vitest run --project dom tests/unit/renderer/src/components/workflow tests/unit/renderer/src/components/agent-inbox`
- `npx vitest run --project lint tests/lint/workflow-ohne-inbox.test.ts tests/lint/feste-texte.test.ts tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts tests/lint/ergebnisformen.test.ts tests/lint/fixtures-ort.test.ts`
- `npx oxlint`, `npm run quality:change`: keine Kante `workflow → agent-inbox`, kein Duplikat von `openQuestions`.
- Greps der Kriterien:
  - `agent-inbox` in den vier Pfaden: leer.
  - `"from": "workflow"` in `.fallowrc.main.jsonc`: ohne `agent-inbox`.
  - `\breviewInbox\b` in `src/` (ganzes Wort): leer. Der wörtliche Grep trifft `previewInboxProfile` (4 Treffer, Inbox), siehe Abweichungen.
  - Testregel (Kriterium 5): `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/workflow tests/unit/shared/workflow tests/unit/renderer/src/components/workflow | grep -E '^-[^-].*\bexpect\('` ohne Treffer, außer den Zeilen des ausgelagerten Falls aus `ReviewChat.test.ts`. Neue Fälle und Dateien sind erlaubt. `\bexpect\(` trifft `expectsResponse` nicht.
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --affected` und `npm run test:e2e:kern`.
- Nach dem Commit `npm run probe:remove -- inbox` (allein laufen lassen, 3–5 min).

### Doku

- `docs/breaking-changes.md` §Erweiterungs-API, Skizze:
  > **Gespräche der Prüfung als Fähigkeit** (erweiterungen/27, Stand <Datum>):
  > - `MainContributions.reviewInbox` ist weg. Der Workflow liest die Gespräche der Prüfung über die Fähigkeit `review-threads` (Haupt: `root`, `links`, `messages`, alle asynchron; Renderer: `chat`, `recipients`, `name`, `state` synchron, `list`, `read`, `ask`, `discard` asynchron, Komponente `deliveries`). Sie bietet nur eine Kern-Erweiterung an (`OFFERED_BY: 'core'`, auch nach erweiterungen/35).
  > - Das Modell (`ReviewThread`, `ReviewMessage`, `ReviewLink`, `openQuestions`) liegt in `src/shared/workflow/review-thread.ts`; `src/shared/agent-inbox/review-thread.ts` ist weg.
  > - Kanäle `inbox.review-thread(s)`, `inbox.ask-review`, `inbox.discard-review`, ihre Daten und die gespeicherten Rückgaben (`chat.messages`) und Verweise bleiben, wie sie sind.
  > - Weg für bestehende Erweiterungen: keiner nötig.
- `docs/howto/neue-kern-erweiterung.md`, Abschnitt „Fähigkeiten“ (26): `review-threads` als Beispiel einer Fähigkeit mit zwei Seiten und Komponente, „Haupt asynchron, damit ein Anbieter später im Host laufen kann; synchron nur, was reaktiv im Fenster gelesen wird“. Die Ausnahme der Inbox in §Probe fällt; 22 hat sie in die Liste verlegt.
- `docs/erweiterungs-api.md`, Abschnitt „Fähigkeiten“ (26): `review-threads` in der Liste, mit „nur Kern bis 35“.
- `.scratch/erweiterungen/specs/architektur.md` §3, Zeile „Verdrahtung in `compose.ts`“: „… Gespräche der Prüfung über die Fähigkeit `review-threads` (27), kein Import des Workflows aus der Inbox“; Prüfung „fallow ohne `workflow → agent-inbox`, Lint `workflow-ohne-inbox`“.
- `docs/architecture.md`, Absatz „Abhängigkeiten und Behälter“: Der Satz zu Fähigkeiten aus 26 nennt `review-threads` (Gespräche der Prüfung; ohne Anbieter Rückgabe und Abnahme ohne Gespräch).
- `GLOSSARY.md`:
  - Der Eintrag **Fähigkeit** (26) zählt `review-threads` mit auf.
  - Beim Eintrag der Prüfnotiz (Zeile 379) ein Satz: „Das *Gespräch der Prüfung* (Modell des Workflows, `ReviewThread`) verbindet Notizen mit einem *Chat*, wenn eine Erweiterung die Fähigkeit `review-threads` anbietet (heute die Inbox).“ Kein neuer Eintrag.

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts`, Z. 213 und 368-380: `reviewInbox` fällt aus dem `Pick`; `reviewThreads` kommt hinein; `inbox`/`inboxCoordinator` fallen. Netto weniger Zeilen.
  - `src/main/ipc/plugins/contributions.ts`: `reviewInbox` und `ReviewInbox` fallen.
  - `compose.ts`: nicht. `plugin-slots.ts`: nicht.
  - Die drei Listen `corePlugins`, `mainPlugins` und `rendererPlugins`: nicht. Nur die Teile der Inbox (`src/shared/plugins/inbox/index.ts`, `src/main/ipc/plugins/inbox/index.ts`, `src/renderer/src/plugins/inbox/index.ts`).
- **Weiter geteilt:**
  - mit 26: `src/shared/capabilities/names.ts`, `index.ts` und die drei Teile der Inbox (26 trägt dort `message-delivery`/`agent-directory` ein; 27 hängt `review-threads` an);
  - mit 35: `names.ts` (`OFFERED_BY`);
  - mit 22: `scripts/quality/plugin-removal.json`;
  - Doku wie bei 26; `.fallowrc.main.jsonc`; `packages/extension-api/types/**`.

### Risiken

- **Alte Stände:** Ein zu strenges `reviewMessage` würde gespeicherte Rückgaben verwerfen, ein `v.object` sie beim nächsten Schreiben kürzen. Darum dieselben Validatoren, `looseObject` und der Test „Ausgabe gleich Eingabe“ mit Fixtures alter Stände.
- **Start beim ersten Gebrauch (19):** Die Zeile `reviewInbox` der Tabelle „Beiträge vor dem Start“ in 19 wird der Stellvertreter der Fähigkeit (26, `standIn`). Der erste Aufruf von `root` startet den Haupt-Teil der Inbox, auch ohne Fenster (Start ohne Klick).
- **`max-lines`:** `routes/workflow.ts` (434 Zeilen) und `all.ts` (444) schrumpfen leicht. `routes/inbox.ts` (302) wird kleiner durch `inbox-review.ts`. Gegen `eslint-suppressions.json` prüfen.
- **Fenster vor dem Laden:** Der Renderer-Anbieter ist Kern, also ohne Stellvertreter, und flackert nicht. Nutzer-Anbieter gibt es nicht (Entscheidung 5).
- **Kriterium 7 hängt an anderen Tickets:** an 22 (die Liste) und an 26 (`profile-presets`). Dazu an Tests des Kerns, die Fakes der Inbox nutzen (`board*.test.ts` u. a.). Diese stehen nach 22 mit Begründung in `except` der Liste; Schritt 8 stellt nur die Tests des Workflows zur Prüfung um. Die übrigen löst das Folgeticket 39 („Kern-Tests ohne Inbox-Fakes“, Blocked by 27).

### Offen (Nutzer): Entschieden am 2026-12-18

1. **`root` antwortet mit `unavailable`.** Das passiert, wenn der Start beim ersten Gebrauch scheitert (über den Host läuft `review-threads` nicht, Entscheidung 5).
   - (a) Wie eine gescheiterte Zuordnung: keine Wurzel, Rückgabe ohne Gespräch, Notizen nicht im Ordner des Fensters.
   - (b) Wie ohne Anbieter (35, Entscheidung 2 wörtlich): Notizen im Ordner des Fensters.
   - **Entschieden (Nutzer, 2026-12-18):** (a). Sie weicht für diese Fähigkeit von der allgemeinen Regel ab („antwortet der Host nicht, ist das `unavailable`, und der Kern verhält sich wie ohne Anbieter“); der Nachtrag der Spec nennt die Ausnahme seit dem Review der Pläne. Verworfen: (b). In einem Worktree liegt die Wurzel der Inbox im Hauptordner. Mit (b) schriebe ein kurzer Ausfall Notizen in einen zweiten Ort, und das Journal eines Tickets wäre geteilt.
2. **Schnelle Abnahme ohne Anbieter.** Heute ist sie mit abgeschalteter Inbox nicht frei (`chatClear` → `false`).
   - (a) Wie heute (Entscheidung 3 „wie heute“, Kriterium 5 „wie vorher“).
   - (b) Frei, wenn kein Gespräch verknüpft sein kann.
   - **Entschieden (Nutzer, 2026-12-18):** (a). Ein Verweis mit offener Frage aus der Zeit mit Inbox bliebe sonst ungesehen. Verworfen: (b).

### Abweichungen vom Ticket

- **Kriterium 1 strenger:** Der Lint-Test verbietet auch `stores/inbox`, `plugins/inbox`, `api.inbox` und `t.inbox` in den vier Pfaden. Sonst bricht die Probe aus Kriterium 7 trotz leerem Grep.
- **Kriterium 4, Prüfweg:** Grep nach `reviewInbox` in `src/` bleibt nicht leer, weil `previewInboxProfile` (Inbox) das Wort enthält. Geprüft wird das ganze Wort (`\breviewInbox\b`).
- **Kriterium 5, Prüfweg:** Es gilt die einheitliche Testregel aus dem Review der Pläne (2026-12-18) statt `git diff -G expect`: keine entfernte oder geänderte `expect(`-Zeile in bestehenden Testdateien, neue Fälle erlaubt. Zeilengenaue Ausnahme ist der Fall mit `ReviewThreads.vue`, der aus `ReviewChat.test.ts` unverändert in einen Test der Inbox zieht.
- **Kriterium 5:** Die Zeilen der Einrichtung in `tests/unit/main/workflow/return-sources.test.ts` ändern sich (`inbox: { current }` → `reviewThreads`), keine `expect`-Zeile. Dazu ändern sich Einrichtung bzw. Importe in `tests/unit/main/ipc/routes/{decide,quick-accept,review-inbox}.test.ts` und `tests/unit/shared/workflow/{recheck,review-handoff}.test.ts`. Der Fall `reviewInbox` in `contributions.test.ts` fällt mit dem Feld.
- **Zu 26:** `reviewRoot` ist heute asynchron (`resolveInboxRoot`); der Plan von 26 ist seit dem Review der Pläne entsprechend berichtigt. Die Haupt-Seite wird ganz asynchron und bleibt auch nach 35 auf `core` (Entscheidung 5).
- **Senden und Verwerfen** ziehen aus dem Workflow in die Inbox (`routes/inbox-review.ts`). Sie sind Kanäle der Inbox und schreiben über `reviewLinks` in Chats der Inbox. Der Workflow behält nur die Leser.
- **Drei Beschriftungen** des Composers ziehen aus `inbox.chatWrites` in `workflow.reviewChat`, wie in 26 die der Rollenwahl.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Offen 1 (a), `unavailable` bei `root` wie eine gescheiterte Zuordnung; Offen 2 (a); einheitliche Testregel mit der Ausnahme aus `ReviewChat.test.ts`; übrige Inbox-Fakes in Kern-Tests → Folgeticket 39.

2026-12-19, Umsetzung (Branch `erweiterungen/27-pruef-domaene`, Basis f570e68e4). Kriterien nicht abgehakt, `stage` unverändert.

**Gebaut:**
- Modell `src/shared/workflow/review-thread.ts`: `reviewId`, `reviewReference`, `reviewEvent`, `reviewQuestion`, `reviewLink`, `reviewThread`, `reviewMessage` (`v.looseObject` mit den Feldern, die der Workflow liest), Antworten der Kanäle, `projectReviewThread`, `linkedThread`, `openQuestions` (generisch) und `REVIEW_OWNER`. Die Inbox liest es: `shared/agent-inbox/model.ts` nimmt UUID, Zeitstempel, Art und Text der Nachricht daraus (kein Duplikat), `questions.ts` re-exportiert `openQuestions` und setzt `INBOX_OWNER = REVIEW_OWNER`, `contract/inbox.ts` und `review-links.ts` (`link` = `reviewLink` + `last`) lesen das Modell. `shared/agent-inbox/review-thread.ts` ist gelöscht. `return-history`, `review-handoff`, `recheck` lesen das Modell.
- Fähigkeit `src/shared/capabilities/review-threads.ts` (Regel `one`, `OFFERED_BY: 'core'`): Haupt `root` (`none`, `unresolved`), `links`, `messages`, alle asynchron; Fenster `chat`, `recipients`, `name`, `state` synchron, `list`, `read`, `ask` (`refused`, `changed`), `discard` (`changed`) asynchron, Komponente `deliveries`.
- Hauptprozess: `ReviewParts.reviewThreads?: () => …` (bei jeder Frage neu, `all.ts`: `capabilities.get('review-threads')`); `reviewBinding` gibt `{ root, id }`, `'none'` oder `undefined`; `createReviewThreads(registry, data, threads)` behält nur die Leser; `captureChat`/`chatClear` lesen `threads.messages`. `notesRoot`: ohne Anbieter oder `none` der Ordner des Fensters, sonst die Wurzel (bei `unresolved`/`unavailable` keine). `reviewInbox` ist aus `MainContributions`, `contributions.ts`, `core-activation.ts` (Getter) und der Inbox weg. fallow: `workflow` ohne `agent-inbox`.
- Inbox, Haupt: `src/main/ipc/routes/inbox-review.ts` mit `inboxReviewThreads` (Anbieter, über `capabilities` angeboten; der Stellvertreter startet die Inbox beim ersten Aufruf wie vorher der Getter) und `inboxReviewRoutes` (`askReview`/`discardReview`, eine Warteschlange je Zusammenbau). `routes/inbox.ts` nutzt dieselbe Umsetzung für die Leser.
- Fenster: Store `review-chat` liest nur `capabilities.get('review-threads')`; ohne Anbieter oder bei `unavailable` `failed`/`unavailable` ohne Wurf. `ReviewChat.vue` (`state()`), `ReviewChatComposer.vue` (`recipients()`, Beschriftungen `recipient`/`draft`/`send` neu in `workflow.reviewChat`), `ReviewChatMessage.vue` (`ReviewMessage`, `<component :is="deliveries">`), `ReviewWaiting.vue`; Namen über `composables/use-review-names.ts`. Anbieter der Inbox: `composables/use-inbox-review-threads.ts` (ohne Komponente), die Schreiber über ihren neuen Store `stores/inbox-review.ts` (ESLint architecture/77: ein Composable schreibt nicht); `deliveries` (`InboxMessageDeliveries.vue`) setzt der Renderer-Teil dazu (fallow: ein Composable importiert keine Komponente).
- Lint `tests/lint/workflow-ohne-inbox.test.ts` (Importe aus `agent-inbox`, `stores/inbox*`, `plugins/inbox`, `api.inbox`, `t.inbox`/`t.value.inbox`, je Regel eine Probe).
- Tests: `tests/unit/shared/workflow/review-thread.test.ts` mit Fixtures `fixtures/workflow/review-thread/` (Rückgabe-Chat alt: Ausgabe gleich Eingabe), `tests/fakes/review-threads.ts` (`message`/`uid` wie `inbox-snapshot`, `fakeReviewThreads`, `fakeRendererReviewThreads`), neue Fälle in `return-sources.test.ts` (Kriterium 6), `tests/unit/main/ipc/routes/inbox-review.test.ts` (Anbieter Haupt + Typtest), `tests/unit/renderer/src/stores/review-chat.node.test.ts`, `tests/unit/renderer/src/composables/use-inbox-review-threads.test.ts`, `tests/unit/renderer/src/components/agent-inbox/ReviewThreads.test.ts` (ausgelagerter Fall), Katalog-Test.
- Doku: `docs/breaking-changes.md`, `docs/howto/neue-kern-erweiterung.md`, `docs/erweiterungs-api.md`, `docs/architecture.md`, Architektur §3, `GLOSSARY.md` (Fähigkeit, Prüfnotiz).

**Abweichungen vom Plan:**
- `ReviewChat.test.ts`: keine Einrichtung mit Probe-Anbieter. Die bestehenden `expect`-Zeilen prüfen `api.inbox.*`; das erfüllt nur der echte Anbieter der Inbox, den `mountWithApp` ohnehin anmeldet. Die Datei bleibt in `plugin-removal.json` mit `followUp` 39. Den Probe-Anbieter nutzt der neue Store-Test.
- Inbox, Fenster: Senden und Verwerfen gehen über den neuen Store `stores/inbox-review.ts` statt direkt im Composable (ESLint-Regel architecture/77); die Komponente `deliveries` setzt der Renderer-Teil ein, nicht das Composable (fallow-Zonen).
- Inbox, Haupt: `inboxReviewThreads` steht mit den Routen in `routes/inbox-review.ts`, nicht unter `plugins/inbox/`: `routes/inbox.ts` darf nicht in den Ordner des Teils importieren (fallow-Zone `ipc → core-plugin-main/inbox`).
- `root` gibt `{ root, id }` ohne `context`; `links` liefert `reviewLink` ohne das Feld `last` der Inbox.
- `notesRoot` folgt Entscheidung 3 und Offen 1 (a): ohne Anbieter Ordner des Fensters, `root` → `unavailable` wie `unresolved` (keine Wurzel).
- `tests/unit/main/ipc/routes/review-inbox.test.ts`: Einrichtung `reviewThreads: () => inboxReviewThreads(…)` statt `inboxCoordinator`, Modell `current` dazu (sonst schriebe der Workflow ohne Anbieter in den Ordner des Fensters).
- `scripts/quality/plugin-removal.json`: Die neuen Dateien der Inbox treffen schon `files` (`routes/inbox*.ts`, `use-inbox-*.ts`, `stores/inbox-*.ts`, `components/agent-inbox/**`, `tests/unit/main/ipc/plugins/inbox/**`), und die vier Muster aus Kriterium 7 standen dort nie (`shared/agent-inbox/` ist keine eigene Datei der Inbox in der Liste). Geändert hat sich die Liste erst mit der Probe, siehe unten (065be4466).

**Testregel, zeilengenau (Basis f570e68e4):**
- `tests/unit/renderer/src/components/workflow/ReviewChat.test.ts` Z. 160, 163, 164: der Fall mit `ReviewThreads.vue` (Z. 154–165) zieht unverändert nach `tests/unit/renderer/src/components/agent-inbox/ReviewThreads.test.ts` (die Ausnahme des Tickets).
- `tests/unit/main/ipc/plugins/contributions.test.ts` Z. 69–82 (`expect` Z. 72, 79, 81): Der Fall „die Gespräche der Prüfung kommen von der Erweiterung …“ fällt mit dem Feld `reviewInbox` (Plan); „abgeschaltet → keine“ prüfen jetzt `use-inbox-review-threads.test.ts` und die Fälle in `return-sources.test.ts`.
- `tests/unit/main/ipc/plugins/core-activation.test.ts` Z. 96 (`expect(contributions.reviewInbox()).toBeUndefined()`) weg und Titel Z. 92 ohne `reviewInbox`: Das Feld gibt es nicht mehr.
- `tests/unit/main/ipc/plugins/inbox.test.ts` Z. 110: `['message-delivery']` → `['message-delivery', 'review-threads']`, die Inbox bietet die neue Fähigkeit an; in der Liste der Beiträge (Z. 119–128, keine `expect`-Zeile) fällt `'reviewInbox'`. Der Helfer `activate` startet die Inbox jetzt über `review-threads.links` statt über den Getter `reviewInbox`.
- `tests/unit/shared/capabilities/catalog.test.ts` Z. 23: `capabilityRules` enthält `'review-threads': 'one'` (Kriterium 3, Katalog kennt die Fähigkeit); dazu ein neuer Fall.
- Nur Einrichtung, keine `expect`-Zeile: `decide.test.ts`, `decide.recovery.test.ts`, `quick-accept.test.ts` (über `fakeReviewThreads`), `return-sources.test.ts` (`inbox: { current }` fällt), `review-inbox.test.ts`, `recheck.test.ts`/`review-handoff.test.ts` (nur Import).

**Prüfungen:** siehe Bericht an den Orchestrator; nicht gelaufen: `npm run check`, `check:fast`, E2E (`--affected` und Kern), Live-Prüfung im Fenster mit abgeschalteter Inbox.

**Probe „Entfernen“:** Auf da39c0c83 lief `npm run probe:remove -- inbox` rot. Die vier Dateien der Prüf-Domäne brachen nicht mehr (`stores/review-chat.ts`, `ReviewChatComposer.vue`, `ReviewChatMessage.vue`, `ReviewWaiting.vue`). Gebrochen haben noch 15 Dateien der Inbox: 11 im Renderer, die eine Ausnahme „bis 27“ beim Kern hielt, dazu `stores/inbox.ts` und 4 im Hauptprozess. Seit 065be4466 kennt `plugin-removal.json` 13 Ausnahmen nicht mehr: die 12 mit „bis 27“ und `InboxAgentMark.vue` („auch im Workflow“). Kein Modul des Kerns importiert diese Dateien noch. `stores/inbox.ts` steht jetzt unter `files`. Damit brechen nur noch vier Dateien:
- `src/main/agent-inbox/{delivery-turn,handoff,jobs,mcp-write}.ts`

Sie lesen den Katalog der Inbox (`t.inbox`, `t.inboxJobs`). Der Workflow importiert sie nicht. Der Kern bindet `src/main/agent-inbox/**` über `src/main/app/inbox-stdio.ts` ein, das Einzelprogramm `inbox` aus `scripts/package/inbox-entry.mjs`. Diese Dateien bekommt die Probe erst grün, wenn der Kern umgebaut wird, und dieser Umbau gehört nicht zu 27: Entweder zieht die Domäne der Inbox im Hauptprozess samt Adaptern in die Erweiterung, oder ihre Texte bleiben im Kern. `worktrees` und `system-monitor` sind grün.

**Nacharbeit nach dem unabhängigen Review (Runde 1):**
- `tests/lint/workflow-ohne-inbox.test.ts` löst jeden Import zum Pfad auf, relativ zur Datei. Das gilt für statische, Seiteneffekt- und dynamische Importe, auch in `defineAsyncComponent`. Damit fällt `from './inbox'` in `stores/review-chat.ts` auf. Der Katalog-Test fängt zusätzlich `m().inbox` und `messages().inbox`. Jede neue Form hat einen Probe-Fall. Die Datei ist in 27 neu und lag auf der Basis nicht, deshalb greift die Testregel hier nicht. Ihre `expect`-Zeilen rufen `broken` jetzt mit Datei auf.
- Neu: `tests/unit/main/ipc/routes/review-root.test.ts` testet Offen 1 (a) und 2 (a) über die Routen. Ohne Anbieter und bei `none` liegen die Notizen im Fensterordner. Bei `unavailable` und `unresolved` landet keine Notiz im Fensterordner, und `reviewNotes`, `changeReviewNotes` und `returnHistory` antworten `unavailable`.
- `quick-accept.test.ts`: Ohne Anbieter gibt die Schnellabnahme nicht frei (`confirm`). Wirft der Anbieter beim Lesen des Chats, bleibt es ebenfalls bei `confirm`. Auch ohne das neue `.catch` endet die Route bei `confirm`, der Fall unterscheidet also nicht. Unterscheiden tut der neue Fall in `return-sources.test.ts`: Dort bleibt das Gespräch mit `messages: null` stehen.
- `quick-check.ts` und `return-sources.ts`: Ein Wurf von `threads.messages` zählt als `unavailable`.
- `review-inbox.test.ts`: Ein Fall mit dem echten Anbieter und `snapshot([message(1)])` zeigt, dass die Nachrichten der Inbox im Chat der Rückgabe landen. Dafür bekommt `setup` den optionalen Parameter `current`; keine `expect`-Zeile ist geändert.
- `inbox-review.ts`: Der Kopfkommentar sagt jetzt, dass die Datei zur Inbox gehört und kein Routen-Modul des Kerns ist.

2026-12-20: Entscheidung des Nutzers eingetragen (Entscheidung 6): Kriterium 7 ist verengt auf „die vier Muster nicht unter den Ausnahmen, keine Datei der Prüf-Domäne bricht in der Probe“. Die übrigen Brüche der Probe `inbox` löst [41](41-texte-der-inbox-im-hauptprozess.md): die Texte der vier Dateien unter `src/main/agent-inbox/` und den Klickdummy `.scratch/mcp-server/prototype/einstellungen/` (`Einstellungen.vue`, `main.ts`). Kriterien nicht abgehakt, `stage` unverändert.

2026-12-21, Abhaken auf fa5c27469 (CI-Lauf 50871030690, Versuch 2: `CI grün`, Unit-Tests 1–3/3, Coverage und fallow, ESLint, E2E (Linux) 1–3/3 grün; Shard 3/3 war im Versuch 1 nur an einem Zeitlimit in `native-office.test.ts` rot). Alle sieben Kriterien abgehakt, `stage: verify`:
- 1: Grep nach `agent-inbox` in den vier Pfaden leer; `tests/lint/workflow-ohne-inbox.test.ts` (18 Fälle) lokal und in den Unit-Shards grün.
- 2: `.fallowrc.main.jsonc:181` erlaubt `workflow` nur `lifecycle`, `page`, `workflows`; Coverage und fallow grün.
- 3: `src/shared/workflow/review-thread.ts`, `src/shared/capabilities/review-threads.ts`, `tests/unit/shared/workflow/review-thread.test.ts` mit `fixtures/workflow/review-thread/`, `tests/unit/shared/capabilities/catalog.test.ts` kennt `review-threads`.
- 4: `grep -rnw reviewInbox src/` leer (der Teilstring trifft nur `previewInboxProfile`).
- 5: Testregel auf dem Diff des Merges 3f9c81831: nur die drei Zeilen der Ausnahme aus `ReviewChat.test.ts` (jetzt in `agent-inbox/ReviewThreads.test.ts`). Auf dem ganzen PR fällt zusätzlich eine Zeile in `FeatureList.test.ts`; die stammt aus 31 (5bc3c9eac), nicht aus 27. Tests unter `tests/unit/main/workflow/` und `tests/unit/shared/workflow/` sowie E2E grün.
- 6: Fälle „ohne Anbieter“ und „geht der Anbieter aus … ohne Neustart“ in `tests/unit/main/workflow/return-sources.test.ts`.
- 7: Die vier Muster stehen nicht in `scripts/quality/plugin-removal.json`. Die Probe `inbox` ist weiter rot, aber ohne Datei der Prüf-Domäne unter `src/`: Es brechen sechs Dateien unter `src/renderer/src/components/settings/` und `src/renderer/src/settings/`, dazu der Klickdummy `.scratch/app-rahmen/prototype/einstellungen-neu/` und Tests. Hinweis für das Review: Unter den Tests bricht `tests/unit/renderer/src/components/workflow/ReviewChat.return.test.ts` (Store `inbox`, `api.inbox`). Das ist ein Kern-Test mit Inbox-Fake, also Umfang von 39.
