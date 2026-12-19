# M15 Arbeitsstände – Spec-Review (718bbb74e..HEAD)

Merged from five parallel read-only reviews (A: 49–52, 72 · B: 53–57 · C: 58, 59, 61, 62, 70, 71 · D: 63–66, 69 · E: 67, 68, 74–77). Lead spot-checked E-P1-1, C-P1-1, C-P1-2 and D/C D12 in code (confirmed).

## Totals
| Group | Criteria | met | partly | not met |
|---|---|---|---|---|
| A 49,50,51,52,72 | 20 | 12 | 8 | 0 |
| B 53–57 | 20 | 17 | 3 | 0 |
| C 58,59,61,62,70,71 | 26 | 12 | 13 | 1 (58.7) |
| D 63–66,69 | 17 | 10 | 7 | 0 |
| E 67,68,74–77 | 34 | 18 | 16 | 0 (77.3 account-switch part unmet) |
| **Sum** | **117** | **69** | **47** | **1** |

## P0
None confirmed. Two borderline items (see P1-1, P1-3).

## P1 (consolidated, deduplicated)
1. Export drops an explicit "Dateifassung" decision for a deselected section – colleague's uncommitted file edit deleted (67/68.2). `src/shared/work-contexts/exchange-compare.ts:296-297` (`if (!section) continue`), conflicts listed over all exportable sections `src/main/work-contexts/exchange-reconcile.ts:85-88`, file holds only selected `src/shared/work-contexts/exchange.ts:135`. Borderline P0 (data loss).
2. D12 "one write target per session" not enforced where agents write: MCP grant dedupes per context only `src/main/work-contexts/mcp-access.ts:334-356`, renderer always `use:'target'` `src/renderer/src/stores/work-context-mcp.ts:36`; re-target/detach leaves old target grant live `src/main/adapters/sqlite/work-context-sessions.ts:57-99`. Agent can write into two contexts (63.1, 61.3, 58.7). Latent P0 once native adapters get tools.
3. Section made private during an in-flight send still goes out: attachment built at reserve (`work-context-sessions.ts:141-147`), pre-provider recheck is context-level only (`src/main/work-contexts/sessions.ts:176-179`). Borderline P0 privacy.
4. Base context / continuation sent twice: any non-`unclear` failure (e.g. `storage` after provider accepted, `native-conversation.ts:337`) settles as `refused`, deletes use row, keeps attachment (`sessions.ts:181`, `work-context-sessions.ts:183-190`); crash leaves 58 usage `pending` without startup cleanup (`work-context-worker.ts:202`), input hides pending (`shared/work-contexts/session-links.ts:89`). (58.2, 58.6, 70.2)
5. Refused 58 send maps to `permission-required` and downgrades the user's permission profile (`sessions.ts:90-96`, `use-native-chat.ts:217-229`); renderer looks only at session grants so revoked durable grant still shows context as sendable (`stores/work-context-sessions.ts:38-41`).
6. Restoring an older `work-contexts.sqlite` revives deleted contexts and revoked grants; `storeId`/`generation` never compared in `openStore` (`work-context-schema.ts:280-295`) (72.2, 51.3).
7. Two windows share one draft row: `INSERT OR REPLACE` by draftId (`work-context-writes.ts:213`), restore adopts newest (`stores/work-context-drafts.ts:156-163`) – a "saved" draft can be overwritten (50.2, 50.4).
8. Deleted context's name stays in worktree view; assignments store not reloaded on `deleted` (`stores/work-context-assignments.ts:45-49`, `WorktreeContexts.vue:60`) (72.3).
9. Brief offers task creation/checkboxes on completed/archived contexts, failure silent in brief (`WorkContextBrief.vue:38,82,114`) (54.3/D42).
10. Back/forward skips archived contexts (`stores/work-contexts.ts:89`) (53.1, 57.3).
11. Status stale after a sources-only send – `settleSources` publishes no event (`src/main/work-contexts/sources.ts:93-96`) (63.2, 65.1).
12. "Arbeitsstand-Zugang" checkbox is dead in packaged builds; session silently starts without MCP (`adapters/work-context-mcp/host.ts:25`, `sessions/start-tools.ts:41-47`, `NewSessionWorkContexts.vue:12`) (69.1).
13. No text-handoff fallback for terminal sessions: `offer()` has no production caller (`mcp-access.ts:330`) (69.1).
14. Conversation excerpts as source not modelled (`shared/work-contexts/sources.ts`) (63.3, D07).
15. D10 ranking by ticket/feature has no caller (`WorkContextSessions.vue:57`, `use-quick-start-here.ts:33`, `stores/new-session.ts:128`) (58.4).
16. 58.7 not met: no evidence focus/drafts survive Git/Terminal/Studio switch; right panel lacks review need/history.
17. 62.1: session-binding, CI and task-completion events never produced; merge only from plain `gh pr merge` (`native-facts.ts:26`).
18. 77.3: account switch not modelled; old review state stays current evidence.

## Live / provider-only
No E2E for 55–57, 63–69 (sources, derivations, MCP), 67, 68, 76, 77. Real Codex/Claude: 59.2 handoff after restart, 61.1 agent contributions (only MCP for Claude terminals), 71 compaction (both adapters `unsupported`), MCP ppid origin proof and session-end teardown, 52.3 split always "Unbekannt", 52.4 narrow field.

---

# Part A (full)
# Review A: M15 tickets 49, 50, 51, 52, 72 (read-only)

Worktree `feature/m15-arbeitsstaende`, range 718bbb74e..HEAD. Paths below are relative to the worktree root.
Tests run (all green, 89 tests): `work-context-deletion`, `work-context-revisions`, `work-contexts` (sqlite), `main/work-contexts/access`, `shared/work-contexts/access`, `work-context-drafts.node`, `shared/sessions/native-context-usage` (`MINIMAP_TEST_WORKERS=2 npx vitest run …`).

Verdict count over the 20 criterion lines: **met 12 · partly 8 · not met 0**. Test citations were checked by reading the bodies for 49, 50, 51 (`access.test.ts:109-200`) and the 72 store tests; the 52 component/reconnect tests and `…deletion.test.ts:102,163,206,299` are cited by title.

---

## Ticket 49 · Speicher (D01, D02, D05, D24, D30, D31)

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 49.1 | Same-named contexts in different projects, and two in one project, get stable separate IDs | **met** | `src/main/adapters/sqlite/work-context-writes.ts:84-101` (`randomUUID` per create, project-scoped), reads scoped by `projectId` in `work-context-rows.ts:44-47,111` | `tests/unit/main/adapters/sqlite/work-contexts.test.ts:68`; real git: `tests/unit/main/work-contexts/work-contexts.test.ts:46` (clone, same title, different id) |
| 49.2 | Linked worktrees share; independent clones stay separate; unclear move binds nothing | **met** | `src/shared/work-contexts/binding.ts:60-80` (`decideBinding`), `src/main/adapters/sqlite/work-context-binding.ts:43-64` (`bind`), anchor from `commondir` in `src/main/work-contexts/checkout-facts.ts:28-46`; `directoryId` uses bigint dev:ino:birthtime (`src/main/adapters/node-files/git-files.ts:120-127`) | sqlite `work-contexts.test.ts:82,92`; `tests/unit/shared/work-contexts/binding.test.ts:22-58`; real git `main/work-contexts/work-contexts.test.ts:46,81,89,102`; manual relink `work-context-relink.test.ts:61,93,110` |
| 49.3 | Create/change without network, account or own repo; after restart and closing the source session content and first revision stay readable | **met** | Local SQLite in userData (`src/main/app/host-parts.ts:107`), folder-only projects (`checkout-facts.ts`), no session dependency in reads | sqlite `work-contexts.test.ts:191` (restart, rev 1); `main/work-contexts/work-contexts.test.ts:46` (plain folder `ordner`); E2E `tests/e2e/jobs/12-nichts-verlieren/arbeitsstand-ueber-neustart.e2e.mjs:29`. "Closing the source session" holds by construction (no reference), not explicitly tested |
| 49.4 | Invalid data handled; unknown newer formats untouched; no file in project | **met** | `src/main/adapters/sqlite/work-context-schema.ts:218-229` (probe header + WAL before any write), `:231-241,265-277` (upgrade in one transaction, `quick_check`, shape check, `foreign_key_check`), `CorruptRow` in `work-context-rows.ts:16-22` | sqlite `work-contexts.test.ts:144,201,215,231,257,275,289,303`; "nothing in project": `main/work-contexts/work-contexts.test.ts:46` (directory listings unchanged) |

Comment-level note (not an AC line): Welle 0 says "Eine frühere Datei darf keine aktuellen Löschungen aufheben". Not implemented: `store.storeId/generation` (`work-context-schema.ts:21,28`) exist but are never compared against anything on open; see finding P1-2.

## Ticket 50 · Revisionen (D04, D13, D23)

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 50.1 | Two windows add different entries on the same base; both survive restart with author, time, source session | **met** (store level) | `work-context-writes.ts:57-73` (provenance per revision), `:178-199` (merge per entry), `src/shared/work-contexts/merge.ts:52-57` | `tests/unit/main/adapters/sqlite/work-context-revisions.test.ts:71` (two clients on one file, restart). Note: the IPC route writes user changes as `{origin:'user'}` only (`src/main/ipc/routes/work-contexts.ts:40,120`), so a window never records a source session; the test's `fensterA` provenance with `sourceSession` (`…revisions.test.ts:14`) is not something the app produces. Real windows only by E2E, none exists for two windows |
| 50.2 | Contradiction and delete-vs-edit keep both versions; an open user draft survives a foreign change and delayed save | **partly** | merge `merge.ts:59-77`, conflicts `work-context-writes.ts:129-131`; drafts separate table `:202-225` | `…revisions.test.ts:87,106,120`; `shared/work-contexts/merge.test.ts:62,71`. **Gap:** a second window opening the same context adopts the first window's draft with the same `draftId` and `operationId` and both overwrite one row (finding P1-1) |
| 50.3 | Duplicate operation ID with same content acts once, different content refused; error after write reconciles without double revision | **met** | `work-context-writes.ts:23-43` (digest, `operation-reused`), `:183-186` (rights before replay); renderer retry with same ID `src/renderer/src/stores/work-context-drafts.ts:20,109-132` | `…revisions.test.ts:143,159`; `tests/unit/renderer/src/stores/work-context-drafts.node.test.ts:52` |
| 50.4 | Crash, storage error, window close with unsaved text; last confirmed version readable, draft saved or explicitly discarded | **partly** | transaction `work-context-schema.ts:170-179`; leave check `work-context-drafts.ts:188-233` (save ≤3 s, else retry/back/discard) | crash (SIGKILL mid-transaction) `…revisions.test.ts:194`; storage error `:215`; close logic `work-context-drafts.node.test.ts:87,123,132`. **Gap:** no E2E for closing/quitting with unsaved draft text; the only E2E (`arbeitsstand-ueber-neustart.e2e.mjs`) waits for "Entwurf gesichert" before restarting |

## Ticket 51 · Abschnittsrechte (D03, D17, D19, D20, D21, D25, D28, D29)

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 51.1 | Private blocks every disclosure; read-only blocks suggestions; suggest changes no content; edit keeps an existing confirmation duty | **met** | `src/shared/work-contexts/access.ts:177-215` (`byRole`, `forChange`, `confirm` → `confirm` effect), `:217-226`; store filter `src/main/adapters/sqlite/work-context-access.ts:69-91` (`visibleContent`), `:109-141` (`guardWrite`); confirm routes to proposal `src/shared/work-contexts/suggestions.ts:108-112`; base context / sources / export filter private via `released()` (`shared/work-contexts/base-context.ts:36-52`, `sources.ts:210-230`, `adapters/sqlite/work-context-exchanges.ts:52-61`); UI never drops `confirm` (`src/renderer/src/stores/work-context-structure.ts:73-75`, `withRole`) | `tests/unit/shared/work-contexts/access.test.ts:42-76`; `tests/unit/main/work-contexts/access.test.ts:59,71,82` |
| 51.2 | Reopen only with same session, instance, agent, account; durable rights only read, same agent and account | **partly** | `access.ts:160-174` (`grantOf`: exact session match, `identity-changed`, durable only by agent+account), `:185-188` (durable → read-only) | `shared/…/access.test.ts:82,93`; `main/…/access.test.ts:109,118`. **Gaps:** (a) `recipientOf` sets `agent = instance = providerId` (`src/main/work-contexts/sessions.ts:26-32`), so in the app "Agent" is never checked independently of the instance (the tests use distinct values); (b) the route refuses every durable grant (`routes/work-contexts.ts:137`), so the restriction holds only vacuously in the app (D19 calls durable read optional; see P2) |
| 51.3 | Revocation during an open preview acts before the next action, also for milestones, lists, search, comparisons; an old version restores no rights | **partly** | Rights outside revisions (`work-context-schema.ts:51-55`); every guarded read checks in the same worker call: list `work-context-worker.ts:75-80`, read/revision/history `:92-98`, milestones/compare/restore `work-context-history.ts:28-31,48-57,85-106`; send gates recheck (`sessions.ts:176-179`, `work-context-sessions.ts:116-167`, `work-context-source-uses.ts`) | `main/…/access.test.ts:130` (after revoke: read, list, revision, history, update, replay of a written operation all denied; search/compare/milestone only via `check()`), `:156` (restore brings no rights back). **Gaps:** no search exists (only `check(...,'search')`); agent tools offer only list/read/load/history/suggest/progress (`shared/work-contexts/agent-tools`), so milestone/compare revocation is proven at service level only; an out-of-app DB restore revives revoked grants (P1-2) |
| 51.4 | Target and extra source checked with the same section rights; source stays read-only; other contexts' settings unchanged | **met** | `access.ts:185-188` (`source-read-only`); source reads through `visibleContent` (`work-context-sources.ts` `sectionsAt`), `loadSource` → `store.revision(..., as)` (`src/main/work-contexts/sources.ts:135-148`); `setSectionRight` keyed by (contextId, section) `work-context-access.ts:147-161` | `shared/…/access.test.ts:127`; `main/…/access.test.ts:169,179` |

## Ticket 52 · Kontextmessung (D40, D41)

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 52.1 | Reported, estimated, last known, unknown with origin; usage, free, percent only for matching data of the same model | **met** | `src/shared/sessions/native-context-usage.ts:97-118`; Claude `reported`/`estimated` with limit from the same model `src/main/adapters/claude-native/context-usage.ts:84,111-115`; UI `src/renderer/src/components/sessions/NativeContextUsage.vue:38-56` | `tests/unit/shared/sessions/native-context-usage.test.ts:17,31,36,42`; `tests/unit/renderer/src/components/sessions/NativeContextUsage.test.ts:35,59`; `tests/unit/main/adapters/claude-native/context-usage.test.ts:28,62` |
| 52.2 | Model switch invalidates; after reconnect last value marked; missing measurement stays unknown | **met** | `native-context-usage.ts:103` (other model → unknown), `lastKnown` `:40-42`; compaction resets `context-usage.ts:72-77` | shared test `:36`; `tests/unit/main/sessions/native-context-reconnect.test.ts:35,51`; `native-store.test.ts:56`; `NativeOptions.test.ts:86,107` |
| 52.3 | Distinguish instructions, skills, files, conversation; removing changes only the unsent draft; no billing claim | **partly** | parts schema `native-context-usage.ts:7-15`, rows `NativeContextUsage.vue:57-62`; removal via store | `NativeContextUsage.test.ts:72` (parts), `:120` (keyboard removal only from draft), `:145`. **Gap:** no provider supplies parts, so all four always show "Unbekannt" (acknowledged); no billing text found in `src/shared/i18n/*/native-options.ts` |
| 52.4 | Hints at 70/85/95 and changed limits tested; no automatic order, no block by estimate; keyboard and narrow field for both core providers | **partly** | levels `native-context-usage.ts:108-115`; settings `renderer/src/components/settings/SettingsGeneral.vue`; `canSend` ignores level (`renderer/src/composables/use-native-chat.ts:154`) | thresholds `native-context-usage.test.ts:49` (it.each 69 999…120 000), `:61,84`; `NativeContextUsage.test.ts:84`; no block `NativeOptions.test.ts:107`; both providers `NativeContextUsage.test.ts:35`. **Gap:** narrow field: no evidence (live only, no E2E/live record in `m15-lauf.md`) |

## Ticket 72 · Löschen (D05, D13, D25, D38, D39, D45)

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 72.1 | Scope incl. revisions, milestones, open contributions, links shown before confirm; cancel changes nothing; no age-based deletion | **met** | `src/main/adapters/sqlite/work-context-deletion.ts:90-116` (read-only scope), `:167-171` (`stale` if scope changed); separate route `src/main/ipc/routes/work-context-deletion.ts` (archive stays in lifecycle); no age-based `DELETE` anywhere in `adapters/sqlite/work-context-*.ts` | `tests/unit/main/adapters/sqlite/work-context-deletion.test.ts:163,206`; `tests/unit/renderer/src/components/work-contexts/WorkContextDeletion.test.ts:81,112` |
| 72.2 | Remove local versions, drafts, rights, conflicts, search data, previews; clean dependents; late writes and restore revive nothing | **partly** | `DELETION_PLAN` `work-context-deletion.ts:35-61` with coverage test, tombstone `deleted_operations` (`work-context-writes.ts:88-90`), dependents `:79-86,144-156`, `secure_delete` (`work-context-worker.ts:200`) + WAL checkpoint `:159-165`; renderer purge `renderer/src/stores/work-context-deletion.ts:41-57` | `…deletion.test.ts:93` (every table), `:102`, `:224` (late create/update/grant/mark/draft/contribute/fact all refused), `:299`, `:382` (no bytes in file or WAL). **Gaps:** an out-of-app restore of the DB file revives deleted contexts and grants (P1-2); renderer leftovers (P1-3, P2); "search data" N/A (no index) |
| 72.3 | Name only briefly in the local success message; other references show "Quelle gelöscht" without the name; also check last context in project | **partly** | notice with TTL `stores/work-context-deletion.ts:59-77`; name-free tombstones `work-context-deletion.ts:127-141`, `work-context-deleted-refs.ts` | `…deletion.test.ts:341` (no name in links/sources); `renderer/src/stores/work-context-deletion.node.test.ts:33,63`; `WorkContextDeletion.test.ts:99`. **Gaps:** worktree view keeps showing the deleted context by name (P1-3); a linked-but-never-sent source disappears silently instead of "Quelle gelöscht" (`work-context-sources.ts:197-203` requires `revision && outcome`); continuation chip vanishes without note (known, 70); "last context in project" only incidental (`…deletion.test.ts:224` has one context) |
| 72.4 | Chats, tickets, external files, git stay; separate file removal confirmed; limits of external backups and local space documented | **met** | Deletion touches only the store; remaining exported files listed `src/main/work-contexts/deletion.ts:29-35,37-57`; removal is a separate Explorer action; `docs/adr/0028-revisionen-und-loeschung.md:29,31` (space, secure_delete, backup limits) | `WorkContextDeletion.test.ts:120`; route `tests/unit/main/ipc/routes/work-context-deletion.test.ts:44` |

---

## Findings

### P0
None confirmed. No path traced lets a private section, a revoked grant or a deleted context through. Every agent read path I traced goes through `guardContext`/`visibleContent` or `checkAccess` with today's stored rights in the same worker call: list, read, revision, history, milestones, compare, restore, contribute, base context (`reserveContext` plus a digest check), sources (`reserveSources`, `loadSource`), derivations, export (`admitForExport` in the store). Revocation is a stored flag and is checked on every call. Delete removes every row of every table in the plan, and a coverage test enforces the plan.

### P1

**P1-1 · Two windows share one draft row, and a draft the window shows as saved can be overwritten (50.2, 50.4)**
`src/renderer/src/components/work-contexts/WorkContextEditor.vue:84` calls `drafts.restore(id)` on open. `src/renderer/src/stores/work-context-drafts.ts:156-163` adopts the newest stored draft unchanged: same `id`, same `operationId`, including one another window has open right now. `saveDraft` is `INSERT OR REPLACE` by `draftId` (`src/main/adapters/sqlite/work-context-writes.ts:213`).
Scenario:
1. Window A types into context X. Draft D is saved, and A shows "Entwurf gesichert".
2. Window B opens X, adopts D and types something else. Its persist replaces row D with B's text.
3. A's process crashes, or A is killed before its `pagehide` persist.
4. A's text is gone, although A had shown it as saved.

If both windows commit, the second gets `operation-reused` for the shared `operationId` and has to confirm again. This contradicts the build note ("Entwürfe eines zweiten Fensters bleiben gespeichert"). `withChange` keeps `id` and `operationId` (`src/renderer/src/work-contexts/draft.ts:37-44`); `draftFor` renews only the `operationId` of a draft in flight (`work-context-drafts.ts:49-53`). Status: traced, not reproduced. Fix: adopt a foreign stored draft only explicitly, or give the adopting window a new `draftId` and `operationId`.

**P1-2 · An out-of-app restore of `work-contexts.sqlite` brings back deleted contexts and revoked grants (72.2, 51.3, Welle 0 notes in 49 and 72)**
`store.storeId` and `generation` exist (`work-context-schema.ts:21,28`, `nextGeneration` in `work-context-rows.ts:32-37`) but are never compared on open (`openStore`, `work-context-schema.ts:280-295`).
Scenario: the user revokes an agent grant or deletes context X. Later a Time Machine, File History or cloud-folder copy of the user data folder is put back. On the next start the deleted content and the revoked grant are active again, without warning.
This is acknowledged in the ticket and in `docs/adr/0028-revisionen-und-loeschung.md:31`. It still leaves the AC clause "Rücksicherung reaktivieren keine gelöschten Daten oder Rechte" unmet, and the Welle 0 requirement ("vor Aktivierung gegen die aktuelle Generation prüfen") is not implemented.

**P1-3 · The deleted context's name stays visible in the worktree view (72.3)**
`src/renderer/src/stores/work-context-assignments.ts:45-49` reloads only on `assignmentsChanged`, `lifecycleChanged`, `changed` and `relinked`. The delete route publishes only `deleted` and `sessionsChanged` (`src/main/ipc/routes/work-context-deletion.ts`), and `purge` (`stores/work-context-deletion.ts:41-57`) does not touch assignments.
Scenario: a worktree view is open (`components/sessions/WorktreeContexts.vue:60`) and the user deletes the context it lists, in this window or another one. The row keeps showing the former title, and the unassign button label repeats it, until some unrelated event reloads the store. Clicking the row opens an editor that answers not-found.

### P2

- **Durable read rights (D19) cannot be granted (51.2).** `src/main/ipc/routes/work-contexts.ts:137` returns `unclear-identity` for every `scope: 'durable'`. The check logic and tests exist, but no user path creates a durable right. D19 calls durable read optional and research 46 justifies the block; acknowledged in the build note.
- **MCP sessions can hold several write targets (D12).** `mcp-access.ts` `grant` (`src/main/work-contexts/mcp-access.ts:334-356`, route `src/main/ipc/routes/work-context-mcp.ts:27-31`) issues one grant per context with the caller's `use`, so one terminal binding can hold live `target` grants on several contexts at once. Nothing enforces "höchstens ein Schreibziel je Session" on this path; each grant is an explicit user act, so it is not a silent wrong-target write.

- **Latent wrong-target write: switching or detaching the target does not revoke the old target grant.** `attachSession` and `detachSession` (`src/main/adapters/sqlite/work-context-sessions.ts:57-99`) only set `role='none'`. `grantOf` (`src/shared/work-contexts/access.ts:160-174`) and `contribute` look only at grants, never at `session_links.role`. Today only MCP sessions get tools (`createAgentTools` is used only in `mcp-access.ts:99`; native adapters are `unsupported` per `m15-lauf.md`), so nothing can exploit this now. Once a native tool channel qualifies (66), an agent can keep writing to its former target after the user picks another target or "Ohne Kontext". That breaks D12 and becomes P0.
- **The send-time recheck covers only the context, not its sections.** `allowed()` in `src/main/work-contexts/sessions.ts:176-179` (and in sources) checks `read` without a section. The gate runs in the `start` route (`src/main/ipc/routes/native.ts:249-257`); `NativeConversation.start` sends immediately or answers `busy` (`src/main/sessions/native-conversation.ts:264-293`), with no queueing in main. So the window is resume + claim between reservation and send; a section made private exactly then still goes out with the reserved text. The digest check at reservation (`work-context-sessions.ts:116-167`) covers everything before that.
- **Source provenance for user writes.** The route never records a source session for window writes (`src/main/ipc/routes/work-contexts.ts:40,120`). The 50.1 test injects one (`…revisions.test.ts:14`), so the "Quellsession" part is only proven for agents.
- **A linked source that was never sent leaves no "Quelle gelöscht" trace** (`work-context-sources.ts:197-203`). The session's source list just loses the row.
- **Renderer stores keep content of a deleted context in memory.** Exchange/reconcile stores are not cleared (known, 68 in `m15-lauf.md`), and the derivations store keeps the previous docs until the next load. Memory only, nothing is persisted.
- **Older build reads the new measurement form as corrupt (52).** `contextUsage` is a `strictObject`, so a downgrade fails on the new fields. Acknowledged in `m15-lauf.md`.
- **Agent identity.** `recipientOf` uses `providerId` as both instance and agent (`sessions.ts:26-32`). Two accounts are separated, but a sub-agent or a second agent of the same instance is indistinguishable (research 46: unclear identities stay blocked).
- **Evidence gaps.** No E2E for two real windows (50.1/50.2), for closing with an unsaved draft (50.4), or for the narrow composer field (52.4). Search (51.3) has no implementation to test.

---

## D-numbers checked

- **49:** D01 (persistent across sessions and restarts) met; D02 (several named contexts per project) met; D05 (local, offline) met; D24 (SQLite, transactional) met; D30 (worktrees share, clones separate) met; D31 (ambiguous binding offered for choice, `relink`) met (`work-context-binding.ts:68-153`).
- **50:** D04 (merge independent contributions, keep conflicts and drafts) partly (P1-1); D13 (versions, restore as a new version) met (`work-context-history.ts:85-106`); D23 (merge per entry against the base) met (`merge.ts`).
- **51:** D03 (autonomy and confirmation per context and section) met; D17 (agent access and export separate) met (`access.ts:177-183`); hiding a section changes no rights, since `setSection` never touches `section_rights` (`work-context-structure.ts`); D19 partly (durable read not grantable); D20 (four levels) met; D21 (edit with a separate confirmation) met; D25 (today's rights on historical and fixed versions) met (`visibleContent` on `revision`/`compare`/`sectionsAt`); D28 (one service authorizes all paths) met, with one shared `checkAccess`; reserve paths call it directly with stored state; D29 (private storage outside the repo, limits stated) met (`host-parts.ts:107`, ADR 0028/0029).
- **52:** D40 (reported / estimated / last known / unknown) met; D41 (thresholds 70/85/95 configurable, no unrequested compaction) met. Compaction and handoff are offered, never triggered (`canSend` ignores the level).
- **72:** D38 (archive reversible, delete confirmed separately) met (separate route and store, "Stattdessen archivieren"); D39 (no age-based deletion, external copies separate) met in code; the external-restore gap is P1-2; D45 (name only in the brief local notice, nothing stored) met, apart from the stale in-memory name in P1-3; D05 and D25 as above; D13: milestones and revisions are removed with the context and counted in the scope.

# Part B (full)
# Review B · M15 Tickets 53–57 (feature/m15-arbeitsstaende, 718bbb74e..HEAD)

Read-only spec review. Paths relative to worktree `C:\Projects\Minimap\.claude\worktrees\m15-arbeitsstaende`.
Build notes in the tickets were not trusted; every verdict below was traced in code and tests.
Test bodies (not just titles) read for: lifecycle adapter :79-146, history adapter :156-222, resolve adapter :95-108, `WorkContextBrief.test.ts:113-175`, `TitleBar.right-draft.test.ts:40-100`, `EnvironmentView.work-contexts.test.ts`, `work-context-navigation.node.test.ts`, `WorkContextConflicts.test.ts:128-152`, structure adapter :56-205.
Spot-run (MINIMAP_TEST_WORKERS=2): `work-context-history`, `work-context-lifecycle`, `work-context-structure` (sqlite adapters), `WorkContextConflicts.test.ts`, `WorkContextBrief.test.ts` — 5 files, 51 tests, all green.

Tally: **20 criteria · 17 met · 3 partly (53.D50, 54.3, 54.4) · 0 not met**

---

## Ticket 53 · Ribbon, Projektliste und Editor verbinden

| # | Criterion | Verdict | Implementation | Test evidence |
|---|---|---|---|---|
| 53.1 | Ribbon (both widths), Suche, Befehl, Zurück/Vor open the same area, DE/EN; old area IDs stay valid | **met** | `src/shared/ribbon-areas.ts:23-53` (`workContexts`, `worktrees`→`workContexts` via `FORMER`), `src/shared/app-menu-commands.ts:176-177` (`go-workContexts` and legacy `go-worktrees`), `src/renderer/src/frame/ribbon.ts` (`PAGE_AREAS.workContext`, `followedArea`), `src/renderer/src/frame/go-commands.ts:54`, `src/renderer/src/search/sources/actions.ts:77-78` | `tests/unit/renderer/src/frame/work-context-navigation.node.test.ts:26,38`; `tests/unit/renderer/src/components/frame/EnvironmentView.work-contexts.test.ts:50,66,132` (both widths, DE+EN); `tests/unit/shared/ribbon-areas.test.ts:63,77,84`; `tests/unit/renderer/src/frame/ribbon-order.node.test.ts:19`; `AppRibbon.test.ts:183`. Search reaches the area only through the command registry; no test opens it from the search dialog itself. |
| 53.2 | List: name, state as word, links, last change; filter, search, empty result, two parallel projects | **met** | `src/renderer/src/work-contexts/list.ts:67-96`, `src/renderer/src/components/work-contexts/WorkContextList.vue:61-101`, `src/renderer/src/composables/use-work-context-rows.ts:14-40`, link count from `src/main/adapters/sqlite/work-context-rows.ts:46` | `tests/unit/renderer/src/work-contexts/list.node.test.ts:34-102`; `tests/unit/renderer/src/components/work-contexts/WorkContextsPanel.test.ts:57,69,75`; project isolation `tests/unit/main/ipc/routes/work-contexts.test.ts:70`, `tests/unit/main/work-contexts/work-contexts.test.ts:46`, `tests/unit/renderer/src/stores/work-contexts.navigation.node.test.ts:60` |
| 53.3 | Edits in the main area survive switching contexts and windows; narrow mode never shows two drawers over the editor | **met** | drafts per context id `src/renderer/src/stores/work-context-drafts.ts:28-60` (stored in DB, adoptable by other windows); drawer exclusivity `src/renderer/src/stores/drawer.ts:30,61,106-140` | `tests/unit/renderer/src/components/work-contexts/WorkContextEditor.test.ts:87` (A→B→A), `:142` (other windows' drafts); `tests/unit/renderer/src/stores/work-contexts.navigation.node.test.ts:43,86,96,117`; `EnvironmentView.work-contexts.test.ts:98` (narrow, two drawers) |
| 53.D50 | Switching between projects: previous project's chat/studio/terminal drafts neither visible nor ready to send; select/back/forward restore only the target project's selection | **partly** | Interpreted as "one window = one project" (`src/renderer/src/stores/environment.ts:7-22`: environment is fixed per window, no in-window switch). Back/forward skip contexts not in this project: `src/renderer/src/frame/pages.ts:46`, `src/renderer/src/composables/use-view-history.ts:67-68`, `src/renderer/src/stores/work-contexts.ts:89`. Main refuses sends to another project's session (`native` route). | `EnvironmentView.work-contexts.test.ts:83`; `work-context-navigation.node.test.ts:62`; `tests/unit/main/ipc/routes/native-work-context.test.ts:104`; `tests/unit/renderer/src/stores/sidebar.test.ts:182`. Isolation of chat/studio/terminal drafts is by construction (separate renderer per window); no test covers the drafts across two windows. Holds only as long as a window cannot change its folder. |
| 53.D53 | Restore respects current width; with the side panel closed, the toggle shows an existing draft visibly and in its accessible name | **met** | `src/renderer/src/frame/right-draft.ts:42-57`, `src/renderer/src/composables/use-right-draft.ts:14-26`, `src/renderer/src/components/frame/TitleBar.vue:60-61` | `tests/unit/renderer/src/frame/right-draft.node.test.ts:8`; `tests/unit/renderer/src/components/frame/TitleBar.right-draft.test.ts:40,76`; `EnvironmentView.work-contexts.test.ts:119-128`; `tests/unit/renderer/src/stores/work-context-review-return.test.ts:63` |

## Ticket 54 · Vorlagen, Aufgaben und Freigabeoberfläche

| # | Criterion | Verdict | Implementation | Test evidence |
|---|---|---|---|---|
| 54.1 | Create every template; rename/move/hide/unhide keep identity, content and rights after restart | **met** | `src/shared/work-contexts/templates.ts:250-311` (11 kinds, 6 templates), `src/main/adapters/sqlite/work-context-structure.ts:35-96`, applied in the create transaction `src/main/adapters/sqlite/work-context-writes.ts:98` | `tests/unit/main/adapters/sqlite/work-context-structure.test.ts:68` (it.each over all 6), `:103` (rename/move/hide/unhide across two restarts, rights and history unchanged); `tests/unit/shared/work-contexts/tasks.test.ts:50` |
| 54.2 | New own sections start private without automation; access, confirmation, base context and export configured separately; "Bearbeiten" removes no checkbox | **met** | `work-context-structure.ts:99-107` (role `private`, confirm=1, export=0, base=0); `src/shared/work-contexts/structure.ts:340-360` (base separate from rights) | `work-context-structure.test.ts:137,154`; `tests/unit/renderer/src/work-contexts/sections.node.test.ts:55,66`; `tests/unit/renderer/src/stores/work-context-structure.node.test.ts:33,51`; `WorkContextBrief.test.ts:152` |
| 54.3 | Without tasks "Noch keine Aufgaben" without a bar; in an editable context create the first task from the right panel; counter and optional priority correct afterwards | **partly** | `src/renderer/src/components/work-contexts/WorkContextBrief.vue:66-116`, `src/shared/work-contexts/tasks.ts:387-425` | `WorkContextBrief.test.ts:49,71,81`; E2E `tests/e2e/jobs/12-nichts-verlieren/arbeitsstand-aufgaben.e2e.mjs:28-68` (not run here). The positive path is met. "Im bearbeitbaren Stand" (D42) is not: `WorkContextBrief.vue:38` makes `editable = !!context`, so a completed or archived context still offers "Aufgabe anlegen" and enabled checkboxes (see P1-1). |
| 54.4 | Show session grants and durable read rights per account and revoke each separately; confirmation rules and section rights stay separate | **partly** (session grants fully; durable rights only reachable with seeded data) | `src/renderer/src/components/work-contexts/WorkContextGrants.vue:33-49`, grouping `src/renderer/src/work-contexts/sections.ts:86`, controls `sections.ts:59`; revoke route `src/main/ipc/routes/work-contexts.ts:140-141`. The route never grants `durable` (`work-contexts.ts:137`), so durable rights can only come from existing data. | `WorkContextBrief.test.ts:126,152`; `sections.node.test.ts:100`; revoke at the store level in the ticket 51 access tests. The durable row in `WorkContextBrief.test.ts:126-150` is injected into the store; no product path can create one, so durable display/revoke is unproven end to end. |
| 54.5 | Short progress from confirmed data; a done task moves no board ticket; template changes leave existing contexts unchanged | **met** | `tasks.ts:421-425` (confirmed entries only), `WorkContextBrief.vue:26` (from `contexts.current`, not the draft) | `tasks.test.ts:35`; `WorkContextBrief.test.ts:81`; `work-context-structure.node.test.ts:64` (no board call); `work-context-structure.test.ts:180` |

## Ticket 55 · Konkurrierende Fassungen direkt entscheiden

| # | Criterion | Verdict | Implementation | Test evidence |
|---|---|---|---|---|
| 55.1 | Own and other version equally weighted, directly choosable; stacked in a narrow window; reject can be undone | **met** (undo = last rejection per window; stacking only proven by CSS) | `src/renderer/src/work-contexts/conflicts.ts:69-90`, `src/renderer/src/components/work-contexts/WorkContextConflict.vue:96-118,166,253`; undo `src/renderer/src/stores/work-context-conflicts.ts:259-269` → reopen check `src/main/adapters/sqlite/work-context-resolve.ts:54-57,83-88` | `WorkContextConflicts.test.ts:128` (same classes, both enabled, container-query source assertion), `:177`; `tests/unit/main/adapters/sqlite/work-context-resolve.test.ts:69,109`. Visual stacking in a narrow window is only proven by asserting the CSS source; live evidence is missing. |
| 55.2 | Combine opens both texts as an editable draft; cancel keeps both versions; independent entries stay editable | **met** (combination draft lives only in memory) | `conflicts.ts:97-101`, `work-context-conflicts.ts:271-281` | `WorkContextConflicts.test.ts:199,303`; `work-context-resolve.test.ts:79` |
| 55.3 | A third change during the decision forces a new comparison; keyboard focus stays at the next sensible step | **met** | client `work-context-conflicts.ts:184-190,246-256` (`seen` snapshot, stale blocks send); server `work-context-resolve.ts:49-52` (`since(entry) > seenBase` → `stale`), checked before merge in `work-context-writes.ts:189-190`; focus `WorkContextConflict.vue:77-87` | `WorkContextConflicts.test.ts:236,271,284`; `work-context-resolve.test.ts:95,114,128` |

Traced: a stale choice cannot overwrite newer content. The decision's base is the compared revision. The server rejects it if the kept version changed after that base, and it does so before merging, so a stale choice never ends up as a new conflict or a silent write.

## Ticket 56 · Versionen vergleichen und wiederherstellen

| # | Criterion | Verdict | Implementation | Test evidence |
|---|---|---|---|---|
| 56.1 | Compare any two versions with author and time; find a milestone after further changes and restart | **met** (app restart and click path not E2E-proven) | `src/main/adapters/sqlite/work-context-history.ts:122-145`; UI both sides selectable `src/renderer/src/components/work-contexts/WorkContextCompare.vue:66-71,89-101` | `tests/unit/main/adapters/sqlite/work-context-history.test.ts:146,156`; `WorkContextVersions.test.ts:93,105,126`. No E2E; restart is proven by reopening the store only. |
| 56.2 | Restore only tests from V3 over V4; V5 keeps everything else from V4; full restore also creates a new version | **met** | `src/shared/work-contexts/history.ts:94-121`, adapter `work-context-history.ts:149-194` (goes through `update` with the seen base) | `work-context-history.test.ts:89,101,112,120`; `tests/unit/shared/work-contexts/history.test.ts:36,53`; `WorkContextVersions.test.ts:156`; `tests/unit/renderer/src/stores/work-context-versions.node.test.ts:31` |
| 56.3 | Current grants apply to compare and restore; concurrently changed entries go through the conflict check | **met** | `guardContext(...,'compare'/'history'/'milestone')` and `visibleContent` filtering `work-context-history.ts:118,138-144,181-184`; restore goes through `guardWrite`/`guardLifecycle`/merge in `work-context-writes.ts:183-194` | `work-context-history.test.ts:130,189,195,204,209,218` |

Traced: milestones are revision numbers plus a name. Re-marking replaces the name and keeps the time (`work-context-history.ts:129-131`); revisions are never rewritten. The milestone list is guarded with today's rights and carries no content. Restore filters candidates by today's read rights, builds ordinary changes with the seen base, and so becomes a conflict instead of overwriting anything changed after that base.

## Ticket 57 · Verknüpfungen und Lebenszyklus

| # | Criterion | Verdict | Implementation | Test evidence |
|---|---|---|---|---|
| 57.1 | Free project plus several feature/ticket/branch links; branch switch or worktree removal deletes no context; stale files flagged before use | **met** | `src/main/adapters/sqlite/work-context-lifecycle.ts:271-315`, `src/main/work-contexts/work-contexts.ts:263-320`, status in `src/main/work-contexts/link-files.ts:29,47`; UI `src/renderer/src/components/work-contexts/WorkContextLinks.vue:61-80` | `tests/unit/main/adapters/sqlite/work-context-lifecycle.test.ts:147`; real git `tests/unit/main/work-contexts/lifecycle.test.ts:47,69`; `WorkContextLifecycle.test.ts:114`. "Before use" is shown in the links view; no flow blocks or flags at the point of handover. |
| 57.2 | Active/paused/completed/archived as words; pause allows manual editing, blocks automatic and agent changes, ends no session | **met** | `src/shared/work-contexts/lifecycle.ts:176-179`; `work-context-lifecycle.ts:40-44` (user = recipient user + origin user); further gates in suggestions, events, sessions, continuations adapters (`lifecycleBlocks(...,'other')`) | `work-context-lifecycle.test.ts:79`; `tests/unit/main/work-contexts/lifecycle.test.ts:86`; `WorkContextLifecycle.test.ts:77`; `WorkContextsPanel.lifecycle.test.ts:72`; `tests/unit/shared/work-contexts/lifecycle.test.ts:43` |
| 57.3 | Completed contexts editable only after resuming; archive searched separately; restore respects the previous state | **met** | `lifecycle.ts:150-163` (`previous`), `work-context-lifecycle.ts:252-261`; worker `open()` gate for drafts and structure `src/main/adapters/sqlite/work-context-worker.ts:83-87`; archive list `work-context-worker.ts:75-80`, `src/renderer/src/composables/use-work-context-rows.ts:18-22` | `work-context-lifecycle.test.ts:102,120`; `WorkContextLifecycle.test.ts:89,106`; `WorkContextsPanel.lifecycle.test.ts:72`; `tests/unit/main/ipc/routes/work-contexts.lifecycle.test.ts:44` |
| 57.4 | New sources default to dynamic when active, otherwise fixed; an existing choice survives a state change | **met** | `src/shared/work-contexts/sources.ts:135-137`, stored at link time `src/main/adapters/sqlite/work-context-sources.ts:243`; `setState` does not touch `session_sources` | `tests/unit/shared/work-contexts/sources.test.ts:45`; `tests/unit/shared/work-contexts/lifecycle.test.ts:52`; `tests/unit/main/adapters/sqlite/work-context-sources.test.ts:128` |

---

## Decisions checked

- **D42** (empty task list): "Noch keine Aufgaben" without a bar is met. "Anlegen nur bei bearbeitbarem Stand" is not respected; see P1-1.
- **D43** (equal versions, combine): met (55.1/55.2).
- **D44** belongs to 68, not to this set. D43's "no preselection" also holds for 55: neither version is preselected and both buttons are enabled.
- **D50/D53**: see 53.D50 and 53.D53.
- **D13/D25** (versions with today's rights): met (56.3).
- **D11/D32/D33** (lifecycle, pause, source defaults): met (57.2–57.4).
- **D34/D16/D17** (own sections private; hiding changes no rights): met (54.1/54.2, `work-context-structure.test.ts:127`).
- **D20/D21** (four roles; "Bearbeiten" keeps confirmation): met. `src/renderer/src/components/work-contexts/WorkContextRights.vue:24,54-81`, `src/shared/work-contexts/access.ts:13`, `sections.ts:59`; tests `sections.node.test.ts:55,66`, `WorkContextBrief.test.ts:152-174` (confirm stays checked and enabled after choosing edit).
- **D23** (merge per entry against the base): met. `src/shared/work-contexts/merge.ts:219-235`; tests `tests/unit/shared/work-contexts/merge.test.ts:27-123`.
- **D35** (priority on tasks; progress from confirmed facts; board separate): met. `tasks.ts:387-425`; tests `tasks.test.ts:8-35`, `work-context-structure.node.test.ts:64`.
- **D30/D31** (shared project for linked worktrees; manual relink): met. `src/main/work-contexts/work-contexts.ts:151-158,314-319`; tests `tests/unit/main/work-contexts/work-contexts.test.ts:46`, `tests/unit/main/adapters/sqlite/work-context-relink.test.ts:93,110`, `WorkContextsPanel.lifecycle.test.ts:92`.
- **D02/D06** (several named contexts with optional links; existing ribbon, list, editor and right panel): met. `work-context-lifecycle.ts:271-293` (links); brief mounted in the existing right panel `src/renderer/src/components/frame/RightSidebarContent.vue:44,150`; tests `work-context-lifecycle.test.ts:147`, `EnvironmentView.work-contexts.test.ts:50`.

---

## Findings

No P0 found. Traced paths:
- Stale conflict decisions are refused server-side before merge (`work-context-resolve.ts:49-52`).
- Restore merges against the seen base and turns concurrent changes into conflicts (`history.ts:105-121`, `work-context-writes.ts:187-194`).
- Compare and restore for agents filter private sections and refuse after revocation (`work-context-history.test.ts:189-218`).
- Archive and restore change only `state`/`previous` and keep revisions, grants, drafts and links (`work-context-lifecycle.ts:246-256`).
- The user-only route keeps restore, mark and conflict decisions with the user; `guardWrite` refuses agents (`work-context-access.ts:109-124`).

### P1

**P1-1 · The right-panel brief offers task creation and completion in completed or archived contexts (D42, 54.3).**
`src/renderer/src/components/work-contexts/WorkContextBrief.vue:38` — `const editable = computed(() => !!context.value)`. It ignores `context.state`. The component comment (`:7`) still says "Bis zum Lebenszyklus (Ticket 57) ist jeder Stand bearbeitbar", which 57 has since changed. The editor itself locks (`WorkContextEditor.vue:70`).
Scenario: open a completed or archived context. The brief shows "Aufgabe anlegen" (`:114`) and enabled checkboxes (`:82`). The user types a task and submits. The store refuses with `denied/closed` (`work-context-writes.ts:183`, `lifecycle.ts:177`), so the brief offers an action D42 limits to editable contexts and then fails. No data is lost.
The brief is mounted in the right panel whenever the editor shows a context (`RightSidebarContent.vue:44,150`). `structure.apply` (`src/renderer/src/stores/work-context-structure.ts:90-95`) only sets `contexts.problem`. That reason appears in the editor's meta line, not in the brief, and the brief's form stays open with the text. In a narrow window the failure is effectively silent.

**P1-2 · Back and forward skip archived contexts (53.1 Zurück/Vor, 57.3 archive).**
`src/renderer/src/stores/work-contexts.ts:89` (`exists`) checks the regular list. That list excludes archived contexts (`src/main/adapters/sqlite/work-context-worker.ts:75-80`, `(c.state='archived')=0`). `src/renderer/src/frame/pages.ts:46` and `src/renderer/src/composables/use-view-history.ts:67-68` use it as the D50 guard.
Confirmed paths:
- An archive row opens through `actions.openWorkContext(id)`, which navigates to `{kind:'workContext', id}` (`WorkContextsPanel.vue:72`, `src/renderer/src/composables/use-sidebar-actions.ts:249-253`).
- Archiving reloads the list (`src/renderer/src/stores/work-context-lifecycle.ts:57,76-89`) and drops the id.

Scenario: open an archived context from "Archiv" (or archive the open one), switch to Inbox, press back. The history entry is treated as another project's context and skipped. The D50 guard catches a legitimate context of this project, a page the user just visited.

### P2

**P2-1 · Links can be changed on completed or archived contexts, server and UI alike.**
`link`, `unlink` and `confirm-link` are not wrapped in `open()` (`work-context-worker.ts:126-128`, `work-context-lifecycle.ts:271-315`), unlike drafts and structure. The UI (`WorkContextLinks.vue`) sits outside the locked fieldset (`WorkContextEditor.vue:142`), so add, remove and adopt stay enabled.
Scenario: a completed context gains, loses or re-confirms links without "Wiederaufnehmen". Links may count as metadata, but this contradicts "Abgeschlossene Vorhaben erst nach Wiederaufnahme editieren" if links are part of the project.

**P2-2 · The combination draft is not refreshed after "Neu vergleichen".**
`work-context-conflicts.ts:212-215` keeps the combination text on recompare.
Scenario: the user combines A+B, a third change sets the kept text to C, and the user recompares. The textarea still holds "A\n\nB" and can be saved with the new base. C is overwritten by a choice the user made explicitly, but nothing marks the draft as built from the old text. This is consistent with "no incoming change overwrites an open user draft", but a hint or merge would be safer.

**P2-3 · Restore, milestone naming and links stay clickable on locked contexts.**
In `src/renderer/src/components/work-contexts/WorkContextEditor.vue:129-178`, only name, conflicts, structure and entries sit inside `<fieldset :disabled="locked">`. `WorkContextVersions` (`:178`), `WorkContextLinks` (`:142`) and `WorkContextCheckouts` are outside it.
Scenario: in a completed context, "Wiederherstellen" in the compare view is enabled; the store refuses with `closed`, since restore goes through `update`. "Meilenstein benennen" succeeds (`mark` has no lifecycle gate). Links change (P2-1). Conflict decisions, by contrast, are correctly disabled: the earlier suspicion about conflicts was checked against the fieldset and dropped.

**P2-4 · The combination draft and undo live only in memory.**
`work-context-conflicts.ts:177-178`. Reload or window close loses the combination text and the undo option. The ticket accepts this, so it is noted only. Both versions stay stored, so nothing is lost.

**P2-5 · Evidence gaps (no defect proven).**
- No E2E for 55, 56 or 57. Restart is proven at the store level only.
- Narrow stacking (55.1) and the compare view are proven by a CSS-source regex only.
- Search-to-area (53.1) has no direct test.
- D50 terminal drafts are not tested.
- The two E2E journeys for 54 were not run here (heavy check in progress).

# Part C (full)
# Review C · M15 tickets 58, 59, 61, 62, 70, 71

Read-only spec review of `feature/m15-arbeitsstaende` (worktree `.claude/worktrees/m15-arbeitsstaende`, range 718bbb74e..HEAD, HEAD 438737fe3). No tests were run. The verdicts come from reading the code and the test files. Line numbers refer to HEAD. Paths are relative to the worktree root.

Production wiring checked: `src/main/ipc/routes/all.ts:255-267` chains `contextGate` (58), then `continuationGate` (70) (`src/main/work-contexts/work-contexts.ts:241`), then `sourceGate` (63) on `native.start`. `projectOf` (`work-contexts.ts:151-158`) refuses an ambiguous or unreadable binding with `relink`, which maps to `permission-required` (`src/main/work-contexts/sessions.ts:90-96`).

Send path traced: NativeComposer submit → `use-native-chat.ts:325-339` → `sendMessage` (`:233-259`, `contexts.blocks` check `:248`) → `stores/native-chat.ts:24-25` → `stores/work-context-sessions.ts:156-169` (adds `workContext` only when the relation is `attached`) → IPC `native.start` → `routes/native.ts:245-259` (`write` → `sessions.find(root, id)` in the window's folder) → `gate.prepare` (reserve in a DB transaction) → `native-conversation.ts:264-292` (resume, `claim`, guard `allowed()` at `:287`) → `send` (`:293-334`, `prepareContext`, `provider.start`) → `settle`.

## Verdicts per criterion

Legend: **met** / **partly** / **not met**. "Impl" is the implementation and "Test" is the proof. "Live" says what only E2E, a live check or a real provider can prove.

### 58 · Schreibziel wählen und Grundkontext aktivieren

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 58.1 | D47: "+ Neue Session" with a native default opens the chat on the right without a dialog. Detail page stays. Focus and "Teile deine Gedanken" send nothing. Terminal default and advanced options stay. | partly | `stores/new-session.ts:125-133` (`nativeQuickStart`), `stores/native-quick-start.ts:104-127`, `composables/use-quick-start-here.ts:31-37`; advanced options stay reachable via `new-session.ts:481` (`new-session-dialog`) and `NewSessionCard.vue:175`; "Teile deine Gedanken" is the h2 in `NativeWorkContext.vue:39` | `tests/unit/renderer/src/stores/new-session.native.test.ts:30,40,47`; `tests/unit/renderer/src/stores/native-quick-start.test.ts:77,88,121`; `tests/unit/main/ipc/routes/native-work-context.test.ts:90` (opening sends nothing) | No test for focus in the input. E2E route 03 is missing (no fake native provider in E2E). Live: only `npm run live` or E2E can show the detail page staying visible. |
| 58.2 | Name and version as a checkable, removable attachment. "Mit Kontext senden" confirms and sends it once with the first prompt. Cancel, empty input, revocation, changed selection and ambiguous worktree prevent an unchecked send. | partly | `NativeWorkContext.vue:47-66`; `NativeComposer.vue:58-62`; `stores/work-context-sessions.ts:111-122,156-169`; main `work-contexts/sessions.ts:145-186`; `adapters/sqlite/work-context-sessions.ts:116-203`; ambiguous binding → `relink` (`work-contexts.ts:156`) | `WorkContextSessions.test.ts:88,104,116`; `NativeChat.work-context.test.ts:97,110,121`; `work-context-sessions.node.test.ts:87,101,118,137`; `work-context-sessions.test.ts` (sqlite) `:81,103,121,134,144`; `main/work-contexts/sessions.test.ts:75,96,105,119` | "Once" breaks after a crash or a `storage` reply following `provider.start` (finding P1-1). In plan mode the label is not "Mit Kontext senden" but the attachment still goes out (P2-1). |
| 58.3 | D48: the "Sessions" tab shows only related chats and drafts with title, agent, working copy and role. Selecting one opens the right session on the right. Main view, empty list, return and restart are checked. No duplicate session, no resend, no lost drafts. | partly | `components/work-contexts/WorkContextSessions.vue:40-58` | `WorkContextSessions.test.ts:130,151`; `native-quick-start.test.ts:88,131` (no second chat) | No test for return, for a restart or for "Hauptansicht" (`openMain`). Live/E2E missing. |
| 58.4 | Suggest ticket, then feature, then branch or worktree, then last use. A tie is offered as a choice with its reason. Quick start without an assignment stays possible. | partly | `shared/work-contexts/session-links.ts:139-151`; `renderer/src/work-contexts/quick-start.ts:164-175`; tie → `stores/work-context-sessions.ts:137-141`, `NativeWorkContext.vue:40-46` | `session-links.test.ts:132,152`; `quick-start.node.test.ts:16,28`; `native-quick-start.test.ts:104,168` | No caller passes `ticket` or `feature`: `native.start` is only called with `{contextId}` (`WorkContextSessions.vue:57`) or `{}` (`use-quick-start-here.ts:33`). In real use only working copy and last use count. |
| 58.5 | The preview holds only released goals, priorities, decisions, tasks and short progress. Selection, cancel and activation alone send nothing. | met | `shared/work-contexts/base-context.ts:16,32-52` (private sections excluded through `released`, also from progress) | `session-links.test.ts:32,43,52`; `work-context-sessions.node.test.ts:67`; `work-context-sessions.test.ts` (sqlite) `:154` | |
| 58.6 | Only the next explicitly sent prompt carries the confirmed version. A changed version or identity needs a new confirmation. An unclear result triggers no repeat. | partly | `adapters/sqlite/work-context-sessions.ts:120-147` (repeat, stale, identity), `:197-200` (consumed after `sent` or `unclear`) | `main/work-contexts/sessions.test.ts:96,119`; sqlite `:103,144` | An unclear result is booked only when the reply reason is exactly `unclear`. A crash, a throw or a `storage` reply after `provider.start` leaves the attachment sendable again (P1-1). |
| 58.7 | A switch keeps the chat draft and at most one write target. The editor shows review need and history on the right, the chat shows the full brief. Switching to Git, Terminal and Studio keeps focus and drafts. | not met | single target only as link role: `work-context-sessions.ts:57-87` | none for focus or drafts across Git, Terminal and Studio; none for "Prüfbedarf und Verlauf rechts" | The build note says this is unproven. The write path does not enforce one target (P1-3). |
| 58.8 | D50 and D51: on a switch from project A to B no input goes to A. Inside A, a chat of another working copy stays open. The real session folder is shown at the input in the sidebar and the main view. If it differs, the current working copy is added, with no folder change and no required dialog. | partly | main guard `routes/native.ts:129-137,251-255` (`sessions.find(root,…)`, `rootOf(page) === item.entry.environment`); `components/sessions/SessionFolder.vue:21-30` with `NativeChat.vue` passing the session's `cwd` (`:141` and others) into the shared `NativeComposer.vue:207` | `native-work-context.test.ts:104` (second window, not a switch in the same window during a send); `tests/unit/renderer/src/components/sessions/SessionFolder.test.ts:85,102` (ticket 75) | No renderer test that switching A→B in one window leaves the A recipient not ready to send. No E2E. |
| 58.9 | D54: origin, current assignment and used version are checked separately. Before sending "Kontext angehängt", after removing the attachment "Hier gestartet · Ohne Kontext", after sending "Verwendet · V…". On a switch of the write target the earlier version actually used is shown. No usage proof from opening or cancel. | partly | `session-links.ts:95-109`; i18n `shared/i18n/de/work-context-sessions.ts:24-34`; list `WorkContextSessions.vue:35-49` | `session-links.test.ts:94,105,115,124`; sqlite `:154`; `WorkContextSessions.test.ts:116` | At the input, after removal, `composer()` returns `none` (`stores/work-context-sessions.ts:103-107`), so "Hier gestartet · Ohne Kontext" appears only in the Sessions tab. Before sending, the input shows "Angehängt · Noch nicht gesendet", not "Kontext angehängt". For a former link with outcome `unclear`, `earlier-used` reads "V… verwendet" (`session-links.ts:107`) (P2-5). |

D-numbers from the comments (D06, D07, D10, D12, D19, D22, D31, D47, D48):
- D22: met. The send confirms, and the provisional grant is written only in `reserveContext` (`work-context-sessions.ts:136-158`).
- D47: partly, as 58.1.
- D12: partly (P1-3).
- D10: partly (58.4).
- D31: an ambiguous binding is refused. A tie is offered as a choice.
- D19: the grant is revocable, and revocation beats approval (`access.ts:160-173`, `work-context-sessions.ts:137,188`). Met.

### 59 · Aus Sessions übernehmen und Agenten wechseln

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 59.1 | Choose excerpts explicitly, edit and cancel the draft. Source chat, working copy and existing drafts stay intact. | met | `composables/use-native-excerpts.ts:21-56`; `sessions/native-excerpts.ts:71-86`; `NativeExcerpts.vue`; entry in `NativeActions.vue` | `NativeExcerpts.test.ts:54,68,80,103`; `native-excerpts.node.test.ts:14,22,29`; `NativeActions.excerpts.test.ts:47` | Deviation: the entry is in the session menu, not the "Übernahme" button at the input (clickdummy). |
| 59.2 | After a restart, switch from Codex to Claude Code. Recipient and version are checked before the handoff. Only the confirmed selection reaches the target, exactly once. | partly | `composables/use-native-handoff.ts:134-200`; `composables/use-handoff-context.ts:18-75`; `stores/native-handoff.ts:56-62` (carry = attach, no send); main draft only: `native-sessions.ts:218-290` (`openBound` seeds `draft`) | `tests/unit/main/ipc/routes/native-handoff-context.test.ts:135,197` (restart via `boot`, fake Codex and Claude); `NativeHandoff.context.test.ts:113,128,144` | Proven only with fakes. Live: real Codex→Claude and an app restart are not proven. The "exactly once" part carries P1-1. |
| 59.3 | No silent transfer of account, rights or conversation details. Without a tool, offer a controlled text draft. | met | target identity from the main binding (`routes/work-contexts.ts:180-185`); no source grants copied; text mode `sessions/handoff-context.ts:88-90,111-115` | `native-handoff-context.test.ts:135` (no grants for target); `NativeHandoff.context.test.ts:166,182`; `handoff-context.node.test.ts:5,28` | The text path books no usage and does no revocation check (P2-4). |

D-numbers: D01, D07, D09 met as above. D19 and D22: the context goes out with the target's first explicit send (`native-handoff-context.test.ts:182-188`). D29: n/a.

### 61 · Vorschläge und direkte Agentenbeiträge

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 61.1 | With default rights, progress, affected files, test results and finished tasks are updated automatically. Agent statements are not shown as checked measurements. | partly | defaults `shared/work-contexts/templates.ts:50,73` (done-tasks, files and tests are `edit` without confirmation); `contributionRoute` `shared/work-contexts/suggestions.ts:108-112`; "laut Agent" `WorkContextBrief.vue:35,120`, origin mark `WorkContextEntries.vue:44` | `tests/unit/main/work-contexts/suggestions.test.ts:65,259,282` | The rule is right in the store. In real use agents can only contribute over MCP (69, Claude terminals). Native adapters have no qualified tools (66, `unsupported`). Files and tests also arrive as `system` facts from 62. Live: no real agent contribution. |
| 61.2 | Goals, requirements, architecture, decisions, blockers, open tasks, next steps and rejected approaches are suggested by default. Two suggestions are decided independently. | met | `templates.ts:73` (`suggest` with confirmation); `adapters/sqlite/work-context-suggestions.ts` `route()`/`insert()` | `suggestions.test.ts:65,112,239` | |
| 61.3 | Rejecting changes no binding content. Accepting rechecks base, state and rights. Deliberately allowed direct changes stay limited to the write target. | partly | reject/accept in `work-context-suggestions.ts`; recheck in `accept` | `suggestions.test.ts:95,131,148,174,185` | The write path decides only from grants and section rights (`work-context-access.ts:49-51`, `work-context-suggestions.ts` `route()`). It never checks `session_links.role='target'`. Several targets per session are possible (P1-3). The store allows rejecting in a paused state while the UI locks it (Sammelliste, P2). |

D-numbers: D03, D20 and D21 met (role table `access.ts:189-196`). D04 and D23 met (base check on accept). D09 met (origin). D43 is in the editor and was not rechecked here.

### 62 · Technische Ereignisse eindeutig zuordnen

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 62.1 | Check task completion, tests with both outcomes, files, blockers, commits, merge, CI, ticket status and session bindings with origin and time. Do not invent unknown results. | partly | `shared/work-contexts/native-facts.ts:22-95`; `shared/work-contexts/board-facts.ts`; `main/work-contexts/events.ts:115-203` | `native-facts.test.ts:31,47,52,65,72,79,101`; `board-facts.test.ts:11,21,34,46`; sqlite events `:64,130`; `events.test.ts:53,61,102,140` | Fact kinds `ci` and `session` exist (`shared/work-contexts/events.ts:22-35`), but nothing produces them. Task completion is never a fact (only via an agent tool). Merge is recognised only as a single `gh pr merge` without `--auto` (`native-facts.ts:26`). `git merge` and compound commands give nothing. "Nicht erfinden" is met (`commandOutcome` `:36-40`). |
| 62.2 | Duplicate and late reports after a switch from A to B act at most once on A. During a pause they are only held. On return, take or discard is offered. | met | `adapters/sqlite/work-context-events.ts:34-62` (`run_targets` pinned at `started`), `recordFact` key dedupe; `routeFact` `events.ts:111-120` | sqlite events `:75,88,97,115`; `events.test.ts:23,81`; `WorkContextEvents.test.ts:81` | |
| 62.3 | Manual check, session switch and compaction use the same rules. Ordinary answers start no further model call. No new CI polling service. | met | `events.ts:178-221` (`refresh`, `switching`, `compaction`); `work-contexts.ts:227-232` | `events.test.ts:42,71,154,182`; `work-context-events.native.test.ts:16`; `work-context-events.node.test.ts:78` | |
| 62.4 | Merge and feature completion name the cause and open references. Only "Abschließen" changes the state. "Weiterarbeiten" or "Später" does not ask the same question again without a new cause. | met | `shared/work-contexts/events.ts:122-153`; `WorkContextClosing.vue`; sqlite `answerClosing` | `events.test.ts` (shared) `:50,55,65`; sqlite `:154`; `WorkContextEvents.test.ts:66,75` | |

D-numbers: D08 met. D09 met (sources `provider/observed/minimap/git/board`). D11 met (only `complete` changes state). D30: `projectOf(session.cwd)` puts facts from worktrees into the shared project. D32 met (hold). D35: progress is only from facts. Board acceptance stays separate.

### 70 · Bestätigte Fortsetzung in neuem Chat

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 70.1 | Available with and without the native capability. Check and redact the base context and switch the recipient. Loaded details only with a new explicit selection. | met | `NativeContext.vue:97-110` (always offered); `composables/use-native-continuation.ts:26-129`; material for the user without private sections (`main/work-contexts/continuations.ts:103-127`, `sources.ts:215,222` via `released`) | `NativeContext.continuation.test.ts` (it.each with and without capability); `continuations.test.ts` (main) `:68`; `NativeContinuation.test.ts:74,96`; `continuation.node.test.ts:9,23` | |
| 70.2 | Cancel keeps the source chat and the context. Opening the draft sends nothing. Only an explicit prompt sends the confirmed version, once. | partly | `stores/native-continuation.ts:59-81` (open, attach without attachment, bind); gate `continuations.ts:56-95`; `adapters/sqlite/work-context-continuations.ts:166-225` | `NativeContinuation.test.ts:87`; `native-continuation.test.ts:69`; main `continuations.test.ts:81,112`; sqlite `:97,118,240,265` | Orphaned `pending` is booked as unclear on startup (`work-context-continuations.ts:87-90`, worker `:202`). However `settle` (`continuations.ts:74`) books every reason except `unclear` as `refused`, including `storage` after `provider.start` (P1-1). |
| 70.3 | A revocation in between forces a new check. Conversation and existing drafts stay readable after a restart. | met | `work-context-continuations.ts:177-205` (block until rebind); `allowed()` with `useDerivation` before the handoff (`continuations.ts:86-90`) | sqlite `:76,130,151,178,196`; main `continuations.test.ts:98,112`; `NativeContinuationDraft.test.ts:55,67` | Open: after a context is deleted, the chip disappears with no "Quelle gelöscht" (P2). |

D-numbers: D07, D22 met. D36 and D37 met (derivation of the user with origin; `continuations.test.ts:145`). D41 met (offer separate from compaction).

### 71 · Native Verdichtung

| # | Criterion | Verdict | Impl | Test | Notes |
|---|---|---|---|---|---|
| 71.1 | Without a proven trigger capability the confirmed continuation is ready. Running work, an open decision and the observer role block the native request. | met (fake provider only) | `shared/sessions/native-compaction.ts:76-89`; `main/sessions/native-compactions.ts:59-106`; `routes/native.ts:262` (`write` blocks the observer) | `shared/.../native-compaction.test.ts:56,72`; `main/sessions/native-compaction.test.ts:52,94`; `NativeCompaction.test.ts:65`; `routes/native-compaction.test.ts:8,36` | Live: both real adapters declare request and completion `unsupported` (`adapters/codex/catalogue.ts:79-81`, `adapters/claude-native/request.ts:44-46`), so in real use the block always shows "nicht verfügbar". |
| 71.2 | Manually started and provider-reported compactions are assigned unambiguously. A duplicate completion report, a cancel or a lost connection trigger no second request. | partly | `native-compaction.ts:107-176` (request ID correlation, `repeated()` heuristic `:121-124`, `unsettled`) | `shared/.../native-compaction.test.ts:88,114,156,196`; main `:59,106` | Duplicate detection for observations is heuristic (same `runId`, no measurement in between). Codex emits for both `thread/compacted` and the `contextCompaction` item (`adapters/codex/turn.ts:106,123`). No real evidence. |
| 71.3 | The previous context is checked by its rights. No summary replaces it. Local history, time, origin and available before and after values survive a restart. | met | `main/work-contexts/events.ts:137-158` (compaction fact plus HEAD check with the same rule, no content); `native-store.ts` (log persisted), `restoredCompactions` | `events.test.ts:154`; main `native-compaction.test.ts:138,153,175`; `shared/...:138` | The "after" value can come from a later run (Sammelliste). |
| 71.4 | A missing follow-up measurement is unknown. For each promised combination, real authorised evidence or a documented open gap. | met (as a documented gap) | `native-compaction.ts:146-150` (no `after` means unknown); `.scratch/native-agent-sessions/research/m15/46-anbieter.md` | `shared/...:138`; `native-compaction-view.node.test.ts:19` | No real authorised evidence for any provider. Only the gap is documented. |

D-numbers: D08 met. D09 met (origin `provider` or `requested`). D18 is n/a here. D40 met (unknown stays unknown). D41 met (`shared/...:210`, `main/...:125`: thresholds start nothing).

## Count

26 criteria: **12 met, 13 partly, 1 not met**.
- 58: 1 met / 7 partly / 1 not met
- 59: 2 / 1 / 0
- 61: 1 / 2 / 0
- 62: 3 / 1 / 0
- 70: 2 / 1 / 0
- 71: 3 / 1 / 0

## Findings

### P0

None confirmed. P1-2 is borderline P0 if privatising a section during an in-flight send counts as "private section sent to an agent".

### P1

**P1-1 · Base context and continuation can go out twice: only the reason `unclear` counts as "possibly sent"**

Code:
- Main settle: `src/main/work-contexts/sessions.ts:181`; `src/main/work-contexts/continuations.ts:74`.
- Store: `src/main/adapters/sqlite/work-context-sessions.ts:183-190` deletes the use and the provisional grant, and the attachment stays.
- `refusedStart` (`src/main/sessions/native-commands.ts:84-93`) maps only `unclear`, `timeout`, `connection-lost` and `invalid-result` to `unclear`. After a successful `provider.start`, `send` returns `persist()` (`native-conversation.ts:337`), which can be `{reason:'storage'}`.
- `routes/native.ts:256-257` has no try/finally, so a throw from `item.start` skips `settle`.
- There is no startup sweep for `context_uses` with `outcome='pending'`. Only continuations have one (`work-context-continuations.ts:87-90`, `work-context-worker.ts:202`).
- The renderer ignores `pending` uses (`shared/work-contexts/session-links.ts:89`), so after a restart the input shows "Kontext angehängt" again.

Scenarios:
- (a) The provider accepts the prompt with the base context, then saving the native register fails (`storage`). The gate books `refused`, deletes the use and the grant, and leaves the attachment. The next prompt with a new commandId gets the base context again.
- (b) The app crashes between `provider.start` and `settle`. After the restart the input shows "Kontext angehängt · Mit Kontext senden", and a second send transmits it again.

This violates 58.2, 58.6 ("einmalig", "keine Wiederholung") and 70.2. The renderer's own handoff maps `storage` to unclear (`stores/markdown-handoff.ts:180`), so the two are inconsistent.

**P1-2 · A section made private during an in-flight send is still transmitted**

Code:
- `reserveContext` builds the text inside its transaction (`work-context-sessions.ts:141-147`), before `item.start`.
- `allowed()` just before the handoff checks only context-level read for the recipient (`sessions.ts:176-179`), not the base digest or section roles.
- Between the two, `item.start` may `resume()` the thread (`native-conversation.ts:275-279`) and then run `prepareContext` (`:299`). This can take seconds.

Scenario: the user clicks "Mit Kontext senden" on a resumed or detached session, then sets "Entscheidungen" to Privat while the thread reconnects. The already built `minimap-work-context.md` with the decisions goes to the agent. Revocation is rechecked here, but privatisation is not. 70 rechecks via `useDerivation`, so it is not affected the same way.

**P1-3 · "Höchstens ein Schreibziel" (D12) is enforced only on `session_links.role`, not on the write path**

Code:
- `contribute` routes by grants and section roles only (`work-context-access.ts:49-51`, `work-context-suggestions.ts` `route()`/`planned()`). There is no `role='target'` check.
- `attachSession` moves the old link to `role='none'` but leaves the old session `target` grant live (`work-context-sessions.ts:62-64`). No grant is revoked on attach or detach.
- The MCP flow (69) grants `use:'target'` for any number of contexts to one binding (`src/main/work-contexts/mcp-access.ts:343-354`; UI `stores/work-context-mcp.ts:36`).

Scenarios:
- (a) A Claude terminal over MCP has "Freigeben" on contexts A and B. Its agent can apply `done-tasks`, `files` and `tests` directly in both and propose in both.
- (b) A session that sent context A gets attached to B (IPC `attachSession`, also modelled as a "Sessionwechsel" in `events.switching`). It can still write directly into A.

This breaks 61.3 and the 58.7 "höchstens ein Schreibziel" clause. It is a wrong-target write that the user granted only indirectly.

**P1-4 · A 58 gate denial resets the user's permission profile and shows a profile error**

Code:
- `refusal()` maps `denied` (revoked, paused, identity-changed) and `relink` to `permission-required` (`sessions.ts:90-96`).
- `rejected()` then sets `profileRefused` and downgrades `requested.profile` to `read-only` when the user has no own references (`use-native-chat.ts:217-229`).
- The 70 gate deliberately remaps this to `wrong-request` (`continuations.ts:65-70`). The 58 gate does not.
- The renderer cannot foresee some denials. `revokedFor` looks only at session grants (`stores/work-context-sessions.ts:38-41`), but `grantOf` denies `revoked` also for an earlier revoked durable grant of the same agent and account (`shared/work-contexts/access.ts:171`).

Scenario: once a durable Codex read grant has been revoked, every new Codex chat with an attached context shows "Kontext angehängt" with an enabled "Mit Kontext senden". Each send fails with a misleading profile message, and an "Arbeitsweise" other than read-only is silently reset. The only way out is "Kontext entfernen".

**P1-5 · D10 ranking by ticket or feature has no caller**

Code: `stores/native-quick-start.ts:60-76` loads links only when `request.ticket || request.feature`, but every call site passes neither (`WorkContextSessions.vue:57`, `use-quick-start-here.ts:33`, `new-session.ts:128`).

Scenario: starting from a ticket that is linked to context A while the worktree is assigned to B suggests B. This is criterion 58.4.

**P1-6 · 58.7 is unproven: focus and drafts across Git, Terminal and Studio, and the editor's right panel**

No test or implementation evidence. The builder's own note says the same. The criterion is not met.

**P1-7 · 62.1 fact sources are missing**

Code: the kinds `session` (session bindings) and `ci` are declared (`shared/work-contexts/events.ts:22-35`), but nothing produces them. Task completion is never a technical fact. Merge is recognised only from a single `gh pr merge` without `--auto` (`shared/work-contexts/native-facts.ts:26`).

Scenario: `git merge feature && git push` in a native session, or a merge in the GitHub UI, produces no merge fact and no completion proposal.

### P2

**P2-1 · Plan mode and "implement plan" send the attachment without the "Mit Kontext senden" label**

Code: the label is suppressed in plan mode (`NativeComposer.vue:58-62`), but `contexts.send` attaches anyway (`stores/work-context-sessions.ts:160`). The implement path skips `canSend` (`use-native-chat.ts:320-323`), so with an open choice or a recheck it hits `blocks` → `permission-required` (`:248`) and goes into the profile reset of P1-4.

**P2-2 · `canSend` ignores a blocked or unclear continuation**

Code: `canSend` (`use-native-chat.ts:154-161`) does not include `continuations.blocks` (`stores/native-continuation.ts:95-99`). The send button stays enabled, and the send returns `wrong-request`.

**P2-3 · Revocation after the guard is not caught (time-of-check race)**

Code: the guard runs at `native-conversation.ts:287`, before `prepareContext` and `save` (`:299-318`), and only then `provider.start`. A revocation in that window is not caught. The window is small.

**P2-4 · 59 text path books nothing**

Code: when the target has no attachment support, the base context goes into the handoff text (`use-native-handoff.ts:99-101`, `sessions/handoff-context.ts:111-115`). This records no use (D14) and does no revocation or privatisation check at send time. The text is visible to the user, so it is not a hidden leak.

**P2-5 · D54 wording**

Code: for a former link whose last use is `unclear`, "Früherer Arbeitsstand · V… verwendet" is shown (`session-links.ts:107`). After removing the attachment the input shows nothing instead of "Hier gestartet · Ohne Kontext" (`stores/work-context-sessions.ts:103-107`).

**P2-6 · 70: deleted context loses its chip silently**

Scenario: when the context is deleted, the continuation chip disappears with no "Quelle gelöscht". No `deleted_refs` entry is written (builder's note, confirmed by the absence of a `deleted_refs` write in `work-context-continuations.ts`).

**P2-7 · 71: unclear block and duplicate detection**

Code: an unclear request blocks until the next normally completed run (`native-compaction.ts:85,180`). Duplicate observation detection is heuristic (`:121-124`).

**P2-8 · 61: paused state and task completion**

The store accepts a reject in a paused context (UI-only lock). Ticking a task adds the done entry directly, but removing it from open tasks is only a suggestion (`suggestions.test.ts:282`), so the task shows both open and done until accepted.

## What only live, E2E or a real provider can prove

- E2E route 03: native quick start from the detail page. No fake native provider in E2E.
- 58.3 and 58.8: restart, return and an A→B switch in one window.
- 59.2: real Codex→Claude Code after an app restart.
- 61.1: real agent contributions. Only MCP for Claude terminals exists, and native tools are `unsupported`.
- 71: a real compaction observation, request or completion. Both adapters declare `unsupported` or `unconfirmed`, and only the gap is documented in `research/m15/46-anbieter.md`.

# Part D (full)
# Review D · M15 tickets 63, 64, 65, 66, 69 (read-only spec review)

Worktree `C:\Projects\Minimap\.claude\worktrees\m15-arbeitsstaende`, branch `feature/m15-arbeitsstaende`, range `718bbb74e..HEAD`.
All paths below are relative to the worktree root. Build notes in the tickets were not trusted; every verdict is from code and tests.
Spot-run: `tests/unit/main/work-contexts/mcp-access.test.ts` and `agent-tools-paths.test.ts` pass (18/18). No other runs (heavy check active).

## Summary

| Ticket | met | partly | not met |
| --- | --- | --- | --- |
| 63 (5 lines incl. D54) | 2 | 3 | 0 |
| 64 (3) | 3 | 0 | 0 |
| 65 (3) | 1 | 2 | 0 |
| 66 (3) | 2 | 1 | 0 |
| 69 (3) | 2 | 1 | 0 |
| **Total (17)** | **10** | **7** | **0** |

No P0 found. Five P1, ten P2 (see Findings).

---

## Ticket 63 · Weitere Quellen gezielt und nur lesend verwenden

**63.1** A einziges Schreibziel, B dynamisch, C projektfremd fest; keine Datei-/transitiven Rechte; fremde Zielsession explizit wählen — **partly**
- Impl: target never a source `src/main/adapters/sqlite/work-context-sources.ts:58-77` (`target`, `dropSource`), link refuses target `:240`; default choice `src/shared/work-contexts/sources.ts:285-287`; source grant always `use='source'` → `source-read-only` `src/shared/work-contexts/access.ts:185-205`; file refs stay text `src/shared/work-contexts/sources.ts:404-417`; only the session's own links are followed (`loadSource`, `src/main/work-contexts/sources.ts:135-148`), so no transitive sources; explicit session pick `src/renderer/src/components/work-contexts/SessionSources.vue:59`.
- Tests: `tests/unit/main/adapters/sqlite/work-context-sources.test.ts:103` (A/B/C), `:243` (no write, no state change, no foreign sources), `tests/unit/main/adapters/sqlite/work-context-sources-target.test.ts:60-89`, `tests/unit/renderer/src/components/work-contexts/SessionSources.test.ts:94`, `tests/unit/main/work-contexts/agent-tools-paths.test.ts:37`.
- Gap: "A ist einziges Schreibziel" is not enforced for grants. The MCP grant path (and the generic grant route) can give one session `use:'target'` on any number of contexts (P1-1).

**63.2** Verknüpft / freigegeben / verwendet / widerrufen; V3 bleibt belegt, V4 erst nach Nachladen — **partly**
- Impl: `sourceStatus` `src/shared/work-contexts/sources.ts:325-338`; uses only after provider accept `src/main/adapters/sqlite/work-context-source-uses.ts:107-143`; word in UI `src/renderer/src/components/work-contexts/SessionSourceRow.vue:68`.
- Tests: `tests/unit/shared/work-contexts/sources.test.ts:57-107`, `tests/unit/main/adapters/sqlite/work-context-sources.test.ts:144,163`, `tests/unit/renderer/src/work-contexts/sources.node.test.ts:38`.
- Gaps: (a) after a send that carries only sources, nothing republishes `work-context-sources.changed`, so open views keep the old status (P1-2). (b) The tool path (`loadSource`) discloses source content without writing a use (P2-1); latent today because no adapter is qualified and MCP sessions cannot have sources.

**63.3** Einzelne Abschnitte nachladen; Gesprächsauszüge nur bei Auswahl; abgeschlossener Quellstand bleibt — **partly**
- Impl: per-section pick and digest `src/shared/work-contexts/sources.ts:360-389`, `src/main/adapters/sqlite/work-context-sources.ts:333-360`, UI `src/renderer/src/components/work-contexts/SessionSourceLoad.vue:45-46`; sources never written, state untouched (`work-context-sources.ts:1-6`, no write op).
- Tests: `tests/unit/shared/work-contexts/sources.test.ts:141,147`, `tests/unit/renderer/src/components/work-contexts/SessionSources.test.ts:120`, `tests/unit/main/adapters/sqlite/work-context-sources.test.ts:243`.
- Gap: conversation excerpts as a source are not modelled at all (P1-4).

**63.4** Feste Version nach Entzug erneut anfordern; alter Inhalt gesperrt; aktiv dynamisch, übrige fest; Zustandswechsel lässt Wahl — **met**
- Impl: `revokeSource` clears `prepared` and revokes `src/main/adapters/sqlite/work-context-sources.ts:292-304`; reserve rechecks grant/rights/digest `work-context-source-uses.ts:27-42`; new grant only through `prepareSource` `:306-327`; `choiceAtLink` `src/shared/work-contexts/sources.ts:285`.
- Tests: `tests/unit/main/adapters/sqlite/work-context-sources.test.ts:128,189,215`, `tests/unit/shared/work-contexts/sources.test.ts:44`, `tests/unit/main/work-contexts/sources.test.ts:109`.

**63.D54** Verknüpft vs. nachgeladene V1; Widerruf sichtbar; keine rückwirkende Nutzung — **met**
- Impl: `src/shared/work-contexts/sources.ts:313-338` (only `sent` counts, `use.revision`, revoked first).
- Tests: `tests/unit/shared/work-contexts/sources.test.ts:57,62,70,84,102`, `tests/unit/renderer/src/work-contexts/sources.node.test.ts:38`.

## Ticket 64 · Zusammenfassungen und redigierte Texte schützen

**64.1** Lokaler Überblick ohne Anbieter; beim Agentenauftrag nur zulässige Quellen — **met**
- Impl: overview `src/main/work-contexts/derivations.ts:87-94` (creator `minimap`, `src/main/adapters/sqlite/work-context-derivations.ts:138-143`); filter `derivationInputs` `src/shared/work-contexts/derivations.ts:154-167`, used in `admittedAt` `work-context-derivations.ts:107-119`.
- Tests: `tests/unit/main/work-contexts/derivations.test.ts:42,56`, `tests/unit/shared/work-contexts/derivations.test.ts:48-67`, `tests/unit/main/adapters/sqlite/work-context-derivations.test.ts:70`.
- Production agent path: the continuation from ticket 70 hands a derivation to an agent only after `useDerivation` checks it for that agent: in the store at reserve time (`src/main/adapters/sqlite/work-context-continuations.ts:197-206`) and again just before the provider call (`src/main/work-contexts/continuations.ts:86-90`). The export from ticket 67 checks with purpose `export` (`src/main/work-contexts/exchange.ts:155`).
- Note: `summaryMaterial` and `summarize` (`src/main/work-contexts/derivations.ts:95-102`) have no production caller, so agent-written summaries cannot be created yet (P2-10).

**64.2** Quellen/Abschnitte/Versionen/Ersteller/Zeitpunkt/Zweck je Dokument; unklare Herkunft keine Weitergabe; veraltet kenntlich — **met** (store and UI; no production consumer)
- Impl: `originSchema` `src/shared/work-contexts/derivations.ts:62-69`; status `:227-237`; unclear → no use `:259-263`; unreadable origin kept `work-context-derivations.ts:60-75`; UI `src/renderer/src/work-contexts/derivations.ts:12-31`.
- Tests: `tests/unit/shared/work-contexts/derivations.test.ts:120-136,170,177`, `tests/unit/main/adapters/sqlite/work-context-derivations.test.ts:84,110,187`, `tests/unit/renderer/src/components/work-contexts/WorkContextDerivations.test.ts:50`.

**64.3** Quelle privat → vor Verwendung sperren oder sicher neu erstellen; Redigiertes eigene Freigabe, kein Quellrecht — **met**
- Impl: `useDerivation` per use with today's rights `src/shared/work-contexts/derivations.ts:252-272`; recreate `replace` `work-context-derivations.ts:156,162`; release bound to digest `:196-210`, `derivations.ts:197-198`.
- Tests: `tests/unit/shared/work-contexts/derivations.test.ts:143-225`, `tests/unit/main/adapters/sqlite/work-context-derivations.test.ts:110,138,156,245`, `tests/unit/main/work-contexts/derivations.test.ts:67,82`.
- Real use paths check before each use: continuation (`continuations.ts:86-90`, sqlite `work-context-continuations.ts:197-203`) and export (`exchange.ts:155-163`).
- Remaining display gap: a user-made overview (`recipient: user`, purpose `read`) still shows "Aktuell" in the Ableitungen tab after one of its sections turns private (P2-2). Agent and export use are still locked.

## Ticket 65 · Verbrauch nach verwendeter Quelle ausweisen

**65.1** Grundkontext, Entwurf und Nachgeladenes unterscheiden; verwendete Fassung bleibt sichtbar — **partly**
- Impl: `src/renderer/src/sessions/context-transmitted.ts:76-180`, `src/renderer/src/components/sessions/NativeContextTransmitted.vue:19-34`.
- Tests: `tests/unit/renderer/src/sessions/context-transmitted.node.test.ts:60,81`, `tests/unit/renderer/src/components/sessions/NativeContextTransmitted.test.ts:101`.
- Gap: after a send with only sources, the open popover stays on "Noch nicht gesendet" (P1-2).

**65.2** Anbieterwerte und Schätzungen getrennt; fehlende unbekannt; keine scheinpräzise Aufteilung — **met**
- Impl: `Amount` estimated only for the unsent draft, otherwise unknown `context-transmitted.ts:17,101,158,209-211`; provider parts only `src/shared/sessions/native-context-usage.ts` and `NativeContextUsage.vue:28-33`.
- Tests: `tests/unit/renderer/src/sessions/context-transmitted.node.test.ts:167,174`, `tests/unit/renderer/src/components/sessions/NativeContextUsage.test.ts:59,72`, `tests/unit/shared/sessions/native-context-usage.test.ts:68`.

**65.3** Nach Modellwechsel, Verdichtung und Widerruf keine veralteten Belegungen; keine geschützten Inhalte in der Historie — **partly**
- Impl: list shows title/version/section count only, never content `context-transmitted.ts:88-104`; revoke suppresses drafts `:153-170,203-212`.
- Tests: model change `NativeContextTransmitted.test.ts:143`, `native-context-usage.test.ts:36`; revoke `context-transmitted.node.test.ts:120`, `NativeContextTransmitted.test.ts:120`.
- Gap: no test for compaction (build note admits it). The claim holds only by construction (the list ignores occupancy).

## Ticket 66 · Native Werkzeuge und Textübergabe angleichen

**66.1** Je qualifiziertem Adapter list/read/load/suggest/progress/history; Fähigkeiten separat ausweisen — **partly**
- Impl: `createAgentTools` `src/main/work-contexts/agent-tools.ts:55-131`, offer separate from rights `src/shared/work-contexts/agent-tools.ts:163-182`; adapters declare `work-context-tools: 'unsupported'` (`src/main/adapters/claude-native/request.ts:41`, `src/main/adapters/codex/catalogue.ts:76`).
- Tests: `tests/unit/main/work-contexts/agent-tools.test.ts:82,115`, `agent-tools-paths.test.ts:121`.
- Gap: no native adapter qualifies, so the only real consumer is MCP. `toolChannel`/`offer` have no production caller and the capability is not shown anywhere in the UI (P2-3).

**66.2** Falsches Konto, unbekannte Session, Widerruf, Schreiben auf Quellen abgewiesen; Konflikte wie im Editor — **met**
- Impl: identity only from the binding `agent-tools.ts:58-61`; central check `src/shared/work-contexts/access.ts:160-226`; write guard `src/main/adapters/sqlite/work-context-access.ts:109-141`.
- Tests: `tests/unit/main/work-contexts/agent-tools.test.ts:164,187,201,214,249`, `agent-tools-paths.test.ts:37,75`, `mcp-access.test.ts:109,136,235`.

**66.3** Textweg bleibt bei fehlender Fähigkeit, keine Schreibrechte, kein Zusatzauftrag — **met**
- Impl: `agent-tools.ts:124-129`; base context as attachment of the explicitly sent job `src/main/work-contexts/sessions.ts:145-186`.
- Tests: `tests/unit/main/work-contexts/agent-tools.test.ts:259`, `agent-tools-paths.test.ts:136`.
- Note: the text path inserts a provisional `use:'target'` grant (`src/main/adapters/sqlite/work-context-sessions.ts:138-151`). No write channel exists today, so it is latent (P2-4).

## Ticket 69 · Optionalen lokalen MCP-Zugang begrenzen

**69.1** Ohne Aktivierung kein Zugriff und keine Änderung externer Konfiguration; unklare Identität → kontrollierte Textübergabe — **partly**
- Impl: nothing listens or writes before a choice (`mcp-access.ts:145-158,183-206`); `--mcp-config=<app-data path>` without `--strict-mcp-config`, no settings or hooks touched (`src/shared/claude/claude-cli.ts:107-109`, `src/main/sessions/start-tools.ts:32-48`); files in app data, 0700/0600 (`src/main/adapters/studio-tool/host.ts:125-138`); unclear origin → `unverified`, token consumed (`mcp-access.ts:263-273`).
- Tests: `tests/unit/main/work-contexts/mcp-access.test.ts:11,22,67,81`, `tests/unit/main/sessions/new-session.work-context-mcp.test.ts:35-66`, `tests/unit/main/work-contexts/mcp-launch.test.ts:58`.
- Gaps: the "kontrollierte Textübergabe" for a terminal session only exists as `offer()` returning `text:'available'` (`mcp-access.ts:330`). It has no production caller, and there is no text handoff UI for terminal sessions (P1-5). In packaged builds the checkbox appears and does nothing (P1-3): `src/renderer/src/components/dialogs/NewSessionDialog.vue:238` renders it inside `<template v-if="background">` with no availability gate.

**69.2** Zweites Terminal erbt keine Bindung; nach Widerruf scheitert nächster Zugriff auch auf feste/historische Fassungen — **met**
- Impl: one-shot token plus origin check `mcp-access.ts:236-261`; the connection is the authority `:276-307`; revoke → `end` revokes grants `:111-121,312-321`; account per binding `mcp:<id>` `src/main/work-contexts/mcp-binding.ts:412-416`; the central check uses today's grants for revisions (`work-context-worker.ts:92-109`).
- Tests: `mcp-access.test.ts:92,109,136,150,159`.

**69.3** Native und MCP identische zulässige Ergebnisse; kein direkter Speicherzugriff — **met**
- Impl: MCP only forwards to `createAgentTools` (`mcp-access.ts:99-105,293-296`); the MCP process only uses pipe and schemas (`src/main/adapters/work-context-mcp/server-run.ts`).
- Tests: `mcp-access.test.ts:226,235`, `mcp-process.test.ts:131,210`. The "native" side in the test is `createAgentTools` with a fake binding, because no native adapter exists.

---

## D-numbers (checked)

| D | Verdict | Evidence / gap |
| --- | --- | --- |
| D07 | partly | Base context plus targeted reload met; conversation excerpts missing (P1-4) |
| D09 | met (64 scope) | Creator minimap/user/agent kept `work-context-derivations.ts:138-143` |
| D12 | partly | Native: target ≠ source enforced; MCP/grant route allows several targets (P1-1) |
| D14 | partly | Send path records the used revision; tool loads leave no record (P2-1) |
| D17 | met | Purpose `export` separate `derivations.ts:42`, test `shared derivations.test.ts:54,225` |
| D18 | partly | Shared tools plus MCP; no native tools; MCP only in dev builds (P1-3) |
| D19 | met | Session grants revocable; MCP account per binding → no durable carry-over `mcp-binding.ts:412` |
| D25 | met | Today's rights on old/fixed revisions `agent-tools.test.ts:99`, `mcp-access.test.ts:109` |
| D28 | met | Every tool op goes through `as()` (`src/main/work-contexts/work-contexts.ts:172-187`) or `loadSource` → `checkAccess`. Traced: list `src/main/adapters/sqlite/work-context-worker.ts:75-80`; read/revision/history `:92-109`; contribute `src/main/adapters/sqlite/work-context-suggestions.ts:208` (read guard) plus `:104-105` (per-section write/suggest decision) and the update path. `history` returns revision metadata only (origin, author, sourceSession, created), no entry text. |
| D29 | partly | Token is the only proof; Windows pipe default DACL (Everyone read) and no remote-client rejection, documented in code but not shown in the UI (P2-6) |
| D31 | partly / unverified | File refs stay text; resolving them per checkout is not done for sources |
| D33 | met | `sources.test.ts:44`, sqlite `:128` |
| D36 | met | Filter before derivation, origin per document |
| D37 | met | Release bound to digest, source rights untouched (sqlite test `:156`) |
| D40 | met | estimated/unknown kept separate |
| D54 | met | see 63.D54 |

## Security trace (requested)

- **Central check:** all six MCP tools → `connect().answer` (`mcp-access.ts:280-297`) → `tools.call` → `createAgentTools.run` → `contexts.as(recipient)` / `loadSource` → store ops with `as` → `guardContext`/`visibleContent`/`guardWrite` → `checkAccess`. No handler skips it, and none was found reading the store directly.
- **Session-end teardown:** relies only on the MCP child exiting with its Claude session, which closes the pipe and triggers `closed()` → `end('ended')`. Minimap has no hook that ends a binding when it archives or closes the session while the `--bg` process keeps running. Provable only live.
- **Revocation/teardown:** user revoke (`revoke`), re-activation, pipe close (`closed()`), app quit (`shutdown`, runs before the store closes because ownership is unwound in reverse) all call `end()`. `end()` disarms the file, revokes grants and sets a final state, after which the next call is refused (`:292`). A grant revoked in the store takes effect immediately through `checkAccess`. Orphans after a crash are swept on first contact per folder.
- **Binding/locality:** Windows named pipe with a random name (`FILE_FLAG_FIRST_PIPE_INSTANCE`); POSIX socket 0600 in a 0700 temp dir. The token (32 random bytes) is required before any call (`not-bound`).
- **Token handling:** the token appears only in the app-data config `env` and in the MCP process env, which deletes it at startup (`pipe-client.ts:228-230`). It is not on the command line, not in `McpBinding` views, and not logged. It is removed from the file after redeem.
- **Claude Code config:** unchanged. There is only a CLI flag pointing to the app-data file. `src/main` has no writes to `.mcp.json`, `.claude.json` or `settings.json`, and no `claude mcp add`; `src/main/adapters/claude-data/settings.ts` only reads.

---

## Findings

### P0
None found.

### P1

**P1-1 · Several write targets per session through MCP (D12, 63.1)**
- Where: `src/main/work-contexts/mcp-access.ts:334-356` only dedupes per context; `src/renderer/src/stores/work-context-mcp.ts:36` always sends `use:'target'`; `src/main/adapters/sqlite/work-context-access.ts:163-183` `grant` has no single-target check. The generic route `src/main/ipc/routes/work-contexts.ts:133-138` has the same gap: it refuses durable grants but accepts `use:'target'` for any context.
- Scenario: the user opens the rights view of context A and clicks "Freigeben" for a connected terminal binding, then does the same in context B. The MCP agent can now `report_work_context_progress` / `suggest_work_context_change` with direct apply on both A and B, so the session has two write targets.

**P1-2 · Sources status and Kontext-Popover go stale after a source-only send (63.2, 65.1)**
- Where: `src/main/work-contexts/sources.ts:93-96` (`settleSources`, no event; in `src/main` only `src/main/ipc/routes/work-context-sources.ts` imports the sources contract and publishes `changed`, and only after user actions); `src/renderer/src/composables/use-context-transmitted.ts:26-31` reloads only on `sessions.uses` or source/context events; `src/renderer/src/stores/work-context-sessions.ts:154-166` reloads `uses` only when a base context was attached; `src/renderer/src/stores/work-context-sources.ts:86`.
- Scenario: a session has no base-context draft and one prepared source V3. The user sends. The provider accepts, the use becomes `sent` and `prepared` is cleared in the DB. The open popover still shows "V3 · Noch nicht gesendet" as a draft, and the sources dialog still shows "bestätigt" instead of "verwendet", until something else triggers a reload.

**P1-3 · The "Arbeitsstand-Zugang" checkbox does nothing in packaged builds**
- Where: `src/main/adapters/work-context-mcp/host.ts:25` (`server` undefined when packaged); `mcp-access.ts:153-158,183-185` returns undefined; `src/main/sessions/start-tools.ts:41-47` silently starts without it; `src/renderer/src/components/dialogs/NewSessionWorkContexts.vue:12` shows the checkbox for any Claude start.
- Scenario: in the shipped app the user ticks "Arbeitsstand-Zugang" and starts a session. It starts without `--mcp-config`, with no message. The rights view then offers this session only "Erst mit neuem Start", and every new start fails the same way. The feature is unreachable for end users, without any explanation.

**P1-4 · Conversation excerpts as a source are not modelled (63.3, D07)**
- Where: `src/shared/work-contexts/sources.ts` models sections only (no excerpt type); the build note confirms it.
- Scenario: a user wants to hand a selected chat excerpt to a session as a read-only source. There is no way to do so, so this part of the criterion cannot be checked.

**P1-5 · No controlled text handoff for terminal sessions with unclear identity (69.1)**
- Where: `src/main/work-contexts/mcp-access.ts:330` (`offer`) has no production caller; no terminal handoff UI exists under `src/renderer/src/components/work-contexts/`.
- Scenario: a Claude terminal session started without access, or whose origin check failed, gets no tools, as intended. Minimap offers no "als Text übergeben" step for it, so the promised fallback exists only as an API return value.

(Five P1 entries in total.)

### P2

- **P2-1** `src/main/work-contexts/sources.ts:135-148`: a tool `load`/`read` of a source discloses content without a `source_uses` row (D14). Because `reserveSources` clears `prepared` (`work-context-source-uses.ts:87`), a tool read after the first send returns an empty entry list while reporting success. This is latent until a native adapter qualifies.
- **P2-2** `src/shared/work-contexts/derivations.ts:227-236` together with `src/main/adapters/sqlite/work-context-derivation-facts.ts:25-33`: a user-made overview (`recipient: user`, purpose read) stays "Aktuell" after a section it used turns private. The digest ignores rights, and the user always passes `checkAccess` for read. Agent use would still be locked.
- **P2-3** The tool capability (`toolOffer`, `src/shared/work-contexts/agent-tools.ts:174-182`) is not shown in the UI, so the "Fähigkeiten separat ausweisen" part of 66.1 is API-only.
- **P2-4** `src/main/adapters/sqlite/work-context-sessions.ts:138-151`: the text path leaves a live provisional `use:'target'` session grant. Any future native write channel would inherit write rights from a pure text handoff.
- **P2-5** `src/main/work-contexts/mcp-access.ts:343-345`: once the user revokes the MCP grant in the generic grants view, "Freigeben" in the MCP row returns the old, revoked grant id as success, and no new grant is created.
- **P2-6** `src/main/adapters/studio-tool/host.ts:6-15,110`: the Windows pipe keeps the default DACL (Everyone read, as the code comment says), so the token is the only barrier. Whether libuv rejects remote clients is unverified. Acceptable under D29 but not disclosed in the UI.
- **P2-10** `src/main/work-contexts/derivations.ts:95-102`: `summaryMaterial` and `summarize` have no production caller, so agent-written summaries cannot be created. Derivations in use today are overviews and redactions (continuation and export check them before use).
- **P2-7** `src/main/work-contexts/mcp-access.ts:123-126`: expiry is lazy, so an unredeemed token stays in the app-data file past 15 minutes until `list`/`redeem` runs. Redeem still rejects it.
- **P2-8** `src/main/app/work-context-parts.ts:54-57`: origin proof is the self-reported `ppid` compared with the `claude agents` pid. It cannot tell the main agent from Claude sub-agents, which share the MCP process (the spec treats sub-agents as unclear; research 46 confirms there is no sub-agent identity). Kept at P2 because the binding account `mcp:<id>` is never shared and holds no durable rights. Whether it works on Windows shim chains can only be shown live.
- **P2-9** `src/main/adapters/sqlite/work-context-sources.ts:266,297,352`: `UPDATE session_sources … WHERE session=? AND contextId=?` without `owner=?`. This is harmless only while session ids are globally unique.
- Also: 65.3 has no compaction test. MCP grants orphaned by a crash appear as active in the grants view until that folder's first MCP list, start or activate (`mcp-binding.ts:432-454`); this is cosmetic, because no identity can match them.

## Only provable live or with a real provider
- MCP redeem with a real `claude --bg` process: does `ppid` match the pid from `claude agents` on Windows, macOS and Linux?
- Claude Code loading `--mcp-config` from app data together with the user's own servers (non-strict).
- No E2E covers sources, derivations, MCP or the popover. The range adds work-context E2E only for tasks and restart (`tests/e2e/jobs/12-nichts-verlieren/arbeitsstand-*.e2e.mjs`).

# Part E (full)
# Review E: M15 tickets 67, 68, 74, 75, 76, 77

Branch `feature/m15-arbeitsstaende`, range `718bbb74e..HEAD`, read-only. Paths are relative to the worktree root `C:\Projects\Minimap\.claude\worktrees\m15-arbeitsstaende`.

I did not trust the build notes. I read the export and import path end to end: `exchange-target.ts`, `exchange.ts`, `exchange-write.ts`, `exchange-reconcile.ts`, `exchange-import.ts`, shared `exchange*.ts`, `access.ts` and the sqlite adapter. I read the renderer stores and components for exchange, the reviews tab, the return path and the series. I ran one `tsx` probe against `exchange-compare.ts`. I ran no vitest, check or E2E.

**Count: 34 criteria. 18 met, 16 partly, 0 not met.** One part of 77.3 (account switch) is not met at all. The criterion counts as partly only because its other three parts are inherited from PR #68.

E2E: no journey covers 67, 68, 76 or 77. Only job 08 (`tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/ausgangslage.mjs:147`, the starting point for the Worktrees group) and job 12 touch work contexts. Everything below is unit or component evidence.

---

## Ticket 67: Markdown export

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | Document format version, path and IDs; headings may be renamed; IDs collapsed in the comparison | met | `docs/arbeitsstaende-austausch.md` (path, format 1, IDs); `src/shared/work-contexts/exchange-format.ts:12-14,41-42`; collapsed: `WorkContextExchangeRows.vue:26-29`, `WorkContextExchangeDecision.vue:37-40` | `tests/unit/shared/work-contexts/exchange-format.test.ts:31,55,65`; `tests/unit/renderer/src/components/work-contexts/WorkContextExchange.test.ts:75` |
| 2 | Preview and file exclude private content, credentials, internal paths, rights and unselected excerpts; the old comparison page stays protected after revocation | **partly** | Per-section export check, private by default: `src/shared/work-contexts/exchange.ts:85-118`, `access.ts:104,177-181,217-222`. Selection: `exchange.ts:135`. Removed rows have no content or name: `exchange.ts:228-235`. Old preview is dropped on rights, content, structure or lifecycle change: `stores/work-context-exchange.ts:119-129`, followed in `composables/use-environment-followers.ts:116-117`. Server recomputes at write: `main/work-contexts/exchange.ts:240-246`. **Credentials and internal paths in entry text are not scanned at all**; only metadata is kept out. | `tests/unit/main/work-contexts/exchange.test.ts:64,81,96,103`; `tests/unit/shared/work-contexts/exchange.test.ts:23`; `tests/unit/renderer/src/stores/work-context-exchange.node.test.ts:66` |
| 3 | Target change, link swap, external change and revocation between preview and confirm abort; an uncertain outcome is reconciled before a retry | met (unit; real-FS race only partly provable, as `docs/arbeitsstaende-austausch.md` "Grenzen" says) | Binding: `main/work-contexts/exchange.ts:200-218,229-233`. Last check inside `files.update`: `exchange-write.ts:107-122`. Target key and `fits`: `exchange-target.ts:26-37`. Uncertain outcome: `exchange-write.ts:124-146,162-166`, `shared/work-contexts/exchange.ts:160-174` | `exchange.test.ts:103,173,187,197,221,236`; `exchange-checkouts.test.ts:90,101` (real git worktrees, junction) |
| 4 | Linking, cancel and preview create no file; only the confirmed state is exported; never stage, commit or push; a changed foreign version stays protected until reconciled | met | Preview reads only (`main/work-contexts/exchange.ts:236-239`); folder created only at write (`exchange-write.ts:179-185`); no git anywhere in the path; protection: `shared/work-contexts/exchange.ts:170-173`, `exchange-reconcile.ts:157-168` | `exchange.test.ts:64,115,164`; `exchange-checkouts.test.ts:72` (`git status` = `?? .minimap/`, HEAD unchanged) |

## Ticket 68: Two-way reconciliation

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | Match renamed or moved entries by ID; missing or duplicate IDs and unknown formats lead to manual review without overwriting | met | `shared/work-contexts/exchange-compare.ts:149-207` (ID only; manual causes at 177-181,159,161); manual state blocks import `main/work-contexts/exchange-import.ts:96-103,164` and export `exchange-reconcile.ts:143,163` | `tests/unit/shared/work-contexts/exchange-compare.test.ts:72,228`; `tests/unit/main/work-contexts/exchange-import.test.ts:84,164` |
| 2 | Show two conflicts at once; no preselection; local, combination and file weighted equally; combination field only after choosing; confirm locked until fully decided | **partly** | UI: `WorkContextExchangeDecision.vue:54-73` (three equal buttons, no default, textarea only when `choice === 'combined'`); locks: `WorkContextExchangeImport.vue:20`, `WorkContextExchangePreview.vue:28`, `exchange-decisions.ts:94-97,131`; server: `exchange-compare.ts:242-246,253-259,281-286`. **But an export decision for a section the user did not select is accepted and then ignored** (finding P1-1). | `exchange-compare.test.ts:123`; `WorkContextExchangeImport.test.ts:94,139`; `exchange-decisions.node.test.ts:22,33`; `exchange-import.test.ts:115` |
| 3 | Cancel and a stale preview keep both versions and open drafts; confirm acts only in the chosen direction; own export does not appear as a foreign import | met | Cancel and stale clear only the preview and keep decisions: `stores/work-context-exchange-reconcile.ts:253-266`. Import goes through `update` against the preview revision: `exchange-import.ts:170-186`. Import does not write the file; export does not write local. Own export: `exchange-reconcile.ts:43-46`, `exchange-write.ts:167-173` | `exchange-import.test.ts:84,139,238` (`textOf` unchanged after an export with "file"); `WorkContextExchangeImport.test.ts:127` |
| 4 | External text creates no rights, tool calls or bindings; removing a now-private section is confirmed separately without disclosure | met | Only `EntryChange` texts with `provenance: user`: `exchange-import.ts:171-179`. Withheld entries ignored: `exchange-compare.ts:163-167`. `withdrawn` count without name: `exchange-reconcile.ts:121-126`; write blocked without `withdraw`: `main/work-contexts/exchange.ts:247`; UI checkbox: `WorkContextExchangePreview.vue:60-63` | `exchange-import.test.ts:187,257` (asserts the private text is absent from the preview JSON); `exchange-compare.test.ts:212` |

## Ticket 74: Worktrees in the work-context navigation

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | Both ribbon widths and languages show only "Arbeitsstände" / "Work Contexts"; positions and shortcuts of other areas stay stable | met (unit) | `src/shared/ribbon-areas.ts:29,35,45`; labels `src/shared/i18n/en/menu.ts:36`, `de/menu.ts:47` | `tests/unit/shared/ribbon-areas.test.ts:63`; `AppRibbon.test.ts:183`; `frame/ribbon.node.test.ts:38`; `ribbon-order.node.test.ts:19`; `WorktreeGroup.test.ts:110` (EN) |
| 2 | Main folder and worktrees reachable without work contexts; grouping, status words, counts, focus, active and current row, ticket progress and session entries kept | met (unit) | `components/work-contexts/WorktreeGroup.vue` reuses `WorktreeList.vue` unchanged (comment at :6) | `WorktreeGroup.test.ts:97,157`; `use-ribbon-counts.test.ts:54` |
| 3 | Stored `worktrees`, `go-worktrees`, search hit, menu and former direct entries open the group with the right focus; no empty page; no second ribbon entry or duplicate search hit | met (unit) | `ribbon-areas.ts:45`; `frame/go-commands.ts:54,140-141`; `stores/sidebar.ts` mapping | `SidePanel.test.ts:126`; `go-commands.node.test.ts:46`; `use-ribbon-areas.test.ts:102`; `sidebar.test.ts:195`; `SettingsGeneral.test.ts:31`; `use-environment-search-sources.test.ts:77`; `WorktreeGroup.test.ts:139,194` |
| 4 | Empty inventory, missing repository, missing working copy and narrow window keep local work contexts reachable; search and status filters lose no worktree permanently | **partly** | `WorktreeGroup.vue` independent of the work-context filter (:6) | `WorktreeGroup.test.ts:117` (no git), `:127` (filter). **Narrow window and height limit have no test**; the build note says live only, and I found no live evidence. |
| 5 | Existing git, session, terminal, studio and workflow paths tested with the previous components; right area keeps its content when opening a working copy | **partly** | Components reused | `WorktreeGroup.test.ts:157,181`; `SessionWorktree.test.ts:16`. The cross-path regression ("Wege ... testen") would need E2E; only job 08's starting point exists, and I saw no run result. |

## Ticket 75: Link work contexts and worktrees both ways

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | Context without worktree, unassigned worktree, n:m, findable both ways; linking changes neither owner, ticket status nor rights | met | `shared/work-contexts/assignments.ts:1-66`; `main/work-contexts/assignments.ts:108-145`; table `main/adapters/sqlite/work-context-schema.ts:83-84` | `tests/unit/main/adapters/sqlite/work-context-assignments.test.ts:51,73`; `main/work-contexts/assignments.test.ts:60`; `renderer/src/work-contexts/checkouts.node.test.ts:38`; `WorktreeContexts.test.ts:88`; `WorkContextCheckouts.test.ts:80` |
| 2 | Preview, current working copy and session write target separate; only a deliberate choice changes the target; neither navigation nor linking sends context, moves processes or changes git files | met | `stores/checkout-selection.ts:18-55` (`choose` is the only mutator, :43-46); assign reads files only, `main/work-contexts/assignments.ts:128-141` | `WorktreeContexts.test.ts:131`; `WorkContextCheckouts.test.ts:112`; `assignments.test.ts:60` |
| 3 | Base, path, branch, sessions, commits, files and diff stay reachable; new session in main, existing or new worktree, with and without context; explicit choice when several match | **partly** | Worktree view components reused (`WorktreeTop.vue:62`); quick start in `stores/native-quick-start` (58) | `native-quick-start.test.ts:104,139,168`. **No test for a new session in a new worktree with a work context**; main-area reachability is only inherited. |
| 4 | Open, copy path, terminal, prepare, merge, clean up, remove worktree and remove missing entry keep their dialogs and rules; main folder never treated as removable | **partly** | `WorktreeActions.vue` reused | `WorktreeContexts.test.ts:98,120` (main folder). No M15 test runs each action through the new group. |
| 5 | Removing, archiving or deleting one side keeps the other; after a path is replaced, neither assignment nor file or export target moves to the new copy; stale references shown after restart | **partly** | Status from folder identity `shared/work-contexts/assignments.ts:60-64`; export/import target refuses a different folder or repository: `main/work-contexts/exchange-target.ts:59-61`; folder ID = dev, inode and birthtime, `main/adapters/node-files/git-files.ts:120-128`; deletion removes rows `work-context-deletion.ts:46,58` | `work-context-assignments.test.ts:99,117`; `assignments.test.ts:94,112`; `checkouts.node.test.ts:45`. **No test proves that the export or import target refuses a replaced path** (`exchange-target.ts:60` is untested). |
| 6 | Project switch, back navigation and new sessions keep the right folder; late tests stay with the original run; search hits and return from chat open the expected view | **partly** | Per-environment choice `checkout-selection.ts:24,45`; run targets in `main/adapters/sqlite/work-context-events.ts:6` | `WorktreeContexts.test.ts:146,156`; `work-context-events.test.ts:75`. Current working copy does not survive a restart (build note). Return from chat into the worktree view: no test found. |
| 7 | D51: with feature/git-panel current, start a chat from the main preview; "Session in main" and the differing current copy stay visible; neither start nor send changes the branch | **partly** | `components/sessions/SessionFolder.vue:3,25-29`; `work-contexts/checkouts.ts` `sessionFolder` | `SessionFolder.test.ts:85,102`; `checkouts.node.test.ts:73`. The real path (start plus send, branch unchanged) needs E2E or a live check; neither exists. |

## Ticket 76: Open reviews from a work context and return

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | Show the PR #68 contract in the target state; one review list and verdict per ticket; same ticket in two contexts shows the same state and counts once per context | met | PR #68 in `main` (6b987b634) and merged; `renderer/src/work-contexts/reviews.ts:62-71` (one per path), `:86` (open from the shared `waiting` list) | `reviews.node.test.ts:54,138,146` |
| 2 | Two same-numbered tickets from different features, separate folders and several worktrees resolved separately; unclear hits stay unassigned; deleted or missing sources disclose nothing private | met | Matched by full path only, `reviews.ts:77-85`; unclear means another copy with unknown version, `:67` | `reviews.node.test.ts:61,67,96,103,109` |
| 3 | In the Reviews tab the left side keeps work contexts and worktrees; open, decided, missing review state and empty state are distinct; no acceptance without a ticket | met | `WorkContextReviews.vue:79-121`; sidebar area `stores/work-context-review-return.ts:38-41,55` | `WorkContextReviews.test.ts:109,120`; `work-context-review-return.test.ts:52` |
| 4 | Selection opens the existing review page with its list; Back returns to the right tab with focus and scroll; Backlog keeps its own back path; a vanished origin returns safely to the overview | met (unit; focus and scroll in a real window unproven, as the build note says) | `work-context-review-return.ts:63-103`; `review-return.ts:132-159`; tab restore `WorkContextEditor.vue:51`; focus and scroll `WorkContextReviews.vue:49-64`; Back button `ReviewPage.vue:49-52` | `work-context-review-return.test.ts:46,52,99,109`; `ReviewPage.return.test.ts:34,48`; `WorkContextReviews.test.ts:150,158`; `review-return.node.test.ts:23-50` |
| 5 | Navigation changes neither git folder, write target, grants nor review status; changed version and unknown base shown by PR #68's rules | **partly** | Navigation only (`work-context-review-return.ts:1-7`); rows reuse `ReviewRow.vue` | `WorkContextReviews.test.ts:133`. "Geänderte Fassung / unbekannte Basis" is only inherited through `ReviewRow`; no M15-entry test covers it. |
| D49 | The Reviews detail tab and the feature Backlog use the same open list; one verdict appears in both and changes no context | met | `reviews.ts:22-23,86` (`board.reviewTickets`) | `reviews.node.test.ts:138,146`; `review-series-single.test.ts:149` |
| D53 | Wide with a chat draft, open the review, shrink to 800 and 390 px, return: list free, previous row focused, draft reopenable, wide restores previous content | **partly** | `work-context-review-return.ts:56-59`. Narrow is `max-width: 760px` (`composables/use-sidebar-drawer.ts:29`), so **800 px counts as wide** | `work-context-review-return.test.ts:63`; `ReviewChat.return.test.ts:125`. There is no resize journey. |

## Ticket 77: Review series, review chat and rework from a work context

| # | Criterion | Verdict | Implementation | Test |
|---|---|---|---|---|
| 1 | A single call neither starts nor replaces a series; the explicit selection contains only matching open tickets; pause and continue keep the review point, diff, reading position and note draft in the same window | **partly** | `WorkContextReviews.vue:34-45,71-78`; `WorkContextSeriesSetup.vue`; `review-series.ts:96-135`; guide state per window and ticket `stores/guide.ts:20-38` | `WorkContextReviews.test.ts:188,207,217`; `review-series-single.test.ts:75` (point, scroll and diff kept, :88/:97), `:110`; `series-flow.node.test.ts:62`. **The note draft is not asserted.** "Fortsetzen" resumes any window series, even a foreign one (finding P2-4). |
| 2 | Only the explicitly running series moves to the next ticket on a verdict; no shared release; the same result is visible from the Backlog and from two contexts; no automatic change to context, agent rights or git | met | `workflow/series-flow.ts:26-29`; `review-series.ts:174-184` | `series-flow.node.test.ts:11,20`; `review-series-single.test.ts:101,149`; `reviews.node.test.ts:138` |
| 3 | On account switch, changed patch, unknown base and rework, do not present the previous review state as current evidence; existing acceptance locks also apply to the M15 entry | **partly (account-switch part not met)** | The review page is reused, so PR #68's locks apply. **Account switch is not modelled anywhere** (build note; I found no implementation). | No M15 test for any of the four cases. |
| 4 | The review chat uses the shared right area; closing restores previous content, focus and draft; two tickets with the same number and a native chat keep separate messages and identities | **partly** | `stores/review-chat.ts:72-82` (open/close with `wasOpen`); drafts per project `:19-28`. **Threads (`rows`) are keyed by ticket path only** (`:14,62-70`; finding P2-5). | `ReviewChat.return.test.ts:34,57`. The native chat side has no test. |
| 5 | A note stays local and refers to review point and version; only explicit send contacts an agent; on return check the selected chat state and note origin; no unasked copy from private contexts | **partly** | `review-chat.ts:100-122` (`send` only on demand) | `ReviewChat.return.test.ts:107`. Note origin and the selected chat state on return are not asserted. |
| D52 | Pause at A, accept or return B separately: B leaves the series, UI returns to the caller; A stays paused with point and draft until resumed; the last single decision leaves no empty resumable series | met (unit) | `series-flow.ts:26-47`; `review-series.ts:166-173`; `work-context-review-return.ts:79-83` | `review-series-single.test.ts:75,123,173`; `series-flow.node.test.ts:47`; `ReviewSeries.test.ts:146` |
| D53 | On return from the review chat, show or collapse previous content by current width; review chat and native session keep separate drafts; the toggle opens the right draft | **partly** | `work-context-review-return.ts:56-59`; `review-chat.ts:79-82` | `ReviewChat.return.test.ts:78,125`. Width journey is live or E2E only and missing. |

---

## Findings

### P0

None confirmed. I traced the paths you named:

- **Export path selection.** The target comes only from a stored assignment `(contextId, checkoutId)`. Folder identity and common git anchor are re-checked at preview and at write (`exchange-target.ts:55-61`). Inside `files.update` the resolved entry is checked again before replacing (`exchange-write.ts:114`). A link target is refused (`exchange-target.ts:28,79`). A wrong `checkoutId` in the confirmation aborts with `target` (`exchange-checkouts.test.ts:101`).
- **Import base.** The import is a genuine three-way compare on per-entry digests (`exchange-compare.ts:135-147`) and is applied through `update` against the preview revision. A late local edit becomes a conflict, never a silent overwrite.
- **Privacy.** Sections without a rights row are private (`access.ts:104,209`). Withheld sections leave the store only as keys (`exchange.ts:105-107`). File entries in withheld sections are ignored (`exchange-compare.ts:163-167`). Removed rows carry neither name nor content.

The closest thing to data loss is P1-1.

### P1

**P1-1. An export decision for a section the user did not select is accepted and silently discarded; the external edit is removed from the file. Borderline P0.**

- **Where:** `src/main/work-contexts/exchange-reconcile.ts:85-88` builds the compare from *all* admitted sections (`local: normalize(..., material.sections)`). The export document contains only the selected sections (`src/shared/work-contexts/exchange.ts:135`). `decideExport` skips items whose section is not in the document (`src/shared/work-contexts/exchange-compare.ts:296-297`, `if (!section) continue`). The write path is `main/work-contexts/exchange.ts:248-250`.
- **Scenario:**
  1. The base file holds sections A and B.
  2. A colleague edits entry B1 in the file.
  3. The user opens Markdown, deselects B and clicks "Export prüfen". The preview is `reconcile` with one item, B1 "changed".
  4. The user chooses **"Dateifassung"** and writes.
  5. The written file has no section B, so the colleague's text is gone from the working copy. If it was uncommitted, it is lost.
- **Evidence:** I confirmed this with a probe (`tsx`, `decideExport(docA, items, [{key: B1, choice: 'file'}])`): the output contains only section A. The preview also lists B as a "removed" row (`exchange.ts:234`), so the removal is visible, but the explicit decision to keep the file version is ignored and the decision UI suggests the opposite. It contradicts 68.2 and the "no silent overwrites" line in 67.
- **Fix:** restrict reconcile items to selected sections, or refuse the write when a decision targets an unselected section.

**P1-2. 77.3: the account switch is not modelled.**

- **Where:** no code; the build note says "Kontowechsel nirgends modelliert".
- **Scenario:** a reviewer switches the Claude account between the review and the decision. The previous review state is still shown as current evidence, and the M15 entry offers acceptance on it. The criterion is explicit, so the ticket cannot leave review with this open.

### P2

**P2-1. A reconcile with zero items allows a write that reverts heading renames and edited derived blocks without any decision.**

- **Where:** `exchange-compare.ts:175-207` compares only the title and entries. `exchange-reconcile.ts:144-145` then sets `state: 'reconcile'` with an empty list. `renderer/src/work-contexts/exchange.ts:47` treats `open === 0` as ready.
- **Scenario:** a colleague renames "## Anforderungen" or edits a `minimap:derived` quote. The preview shows "reconcile · alles entschieden", and the write restores the old heading and derived text.
- **Doc conflict:** `docs/arbeitsstaende-austausch.md` says heading renames and derived blocks are not *imported*. The same doc says "jede Änderung der Datei braucht eine Entscheidung" for export, and these file changes get none.

**P2-2. An entry imported from the file gets a new local ID, but the new base stores digests under the file's ID. The colleague's next edit shows as a conflict, and choosing it creates a duplicate.**

- **Where:** `exchange-compare.ts:268-269` (`newId()`); `exchange-import.ts:138-149` (`agreed` from the file IDs).
- **Scenario:**
  1. Import adds F as local N.
  2. Before the next export, the colleague edits F in the file.
  3. The next import shows F as a conflict "lokal: nicht vorhanden / Datei: neuer Text", because N is not in the file.
  4. Choosing "Dateifassung" adds another new entry. The context now holds both N (old text) and N2 (new text).

**P2-3. A "Dateifassung" choice on export lasts only until the next export.**

- After the export, base equals the file while local still holds its own text (`exchange-import.test.ts:238`).
- The next routine export sees the file unchanged since base (`shared/work-contexts/exchange.ts:170`). It therefore writes the local text back without asking.
- The row shows the change, but no decision is requested. This is consistent with "Die Wahl wirkt nur auf die Datei", but it surprises the user.

**P2-4. The Reviews tab offers "Prüfung fortsetzen" for any series in the window, not one for this context, and hides "Prüfung starten" meanwhile.**

- **Where:** `WorkContextReviews.vue:71-76`, `:42-45`.
- **Scenario:**
  1. A series runs from the Backlog or from context X.
  2. In context Y's Reviews tab, the user sees "fortsetzen". Clicking it resumes X's tickets and arms the return to Y (`returning.arm(props.id, head.path, ...)`).
  3. The user cannot start a series of Y's open tickets until the other series is closed. This conflicts with 77.1's "nur passende offene Tickets".

**P2-5. Review-chat threads are cached per ticket path, not per project.**

- **Where:** `stores/review-chat.ts:14,62-70`. `rows` is not cleared on an environment switch; only `selected`, `origin` and drafts are project-scoped (`:84-91`). `send` reads `rows.get(path)?.reference` and `pending.requestId` (`:103-107`).
- **Scenario:** with worktrees of one repo, the same relative ticket path is common. After switching the window to the other project, `thread()` and `paths` show the previous project's thread for that path until `refresh` or `list` replaces it. If `refresh` fails as `unavailable` (`:56-58`), the stale row stays, and a send carries the other project's reference.
- **Severity:** P2, because main probably scopes by window. Not verified in main.

**P2-6. Series vs guide pause (behaviour change from PR #68, flagged in the 77 build note).**

- **Where:** `review-series.ts:48-53` sets `running = false` on a guide pause. The guide's own resume (`composables/use-guided-review.ts:150-159`) does not restore it. A verdict then goes through `settleInSeries` (`series-flow.ts:27-28`) to `drop` plus `leave` instead of `advance`.
- **Scenario:**
  1. Series A→B runs from the Backlog.
  2. On A the user pauses the guide, then resumes it with the guide's toggle rather than the series button `ReviewPage.vue:54-61`.
  3. The user accepts A.
  4. A leaves the series and the UI jumps back to the Backlog instead of opening B.
- **Note:** this is defensible under D52 ("pausierte Serie wartet auf ausdrückliches Fortsetzen"), but two different "Fortsetzen" buttons on one page make the outcome surprising. It needs a product decision.

**P2-7. D53 at 800 px.**

- **Where:** the narrow breakpoint is 760 px (`composables/use-sidebar-drawer.ts:29`). D53's 800 px step therefore exercises the wide path.
- **Effect:** the right column stays open beside the review list. Whether "Prüfliste bleibt frei" holds at 800 px is unproven.

**P2-8. Evidence gaps that block a clean move to review.**

- No E2E covers 67, 68, 76 or 77.
- No test covers the export or import target after a path replacement (`exchange-target.ts:60`).
- The native-chat half of 77.4 has no test.
- The note draft in 77.1 is not asserted.
- The 68 build note says ticket 72 does not clear the exchange and reconcile stores in the renderer on delete. I did not verify this. `open()` resets only when the id changes, so a deleted id's preview would stay until navigation.
