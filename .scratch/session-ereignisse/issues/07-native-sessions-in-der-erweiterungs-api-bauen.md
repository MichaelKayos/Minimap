---
stage: verify
---
# 07: Native Sessions in der Erweiterungs-API bauen

**What to build:** `sessions.list` und `sessions.status` der Erweiterungs-API führen native Sessions (Claude und Codex) mit `status`, `title`, `kind`, `provider` und, für native Einträge, `lastRun`. Jede Kennung, die eine Erweiterung in `session.*` sieht, lässt sich damit nachschlagen.

**Type:** task

**Blocked by:** nichts (01–03 sind gebaut)

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q12–Q18. Grilling: [06](06-native-sessions-in-der-erweiterungs-api.md).

Stellen: Vertrag `src/shared/contract/extension-api.ts` (`SESSION_WORDS` :45, Anfrage `extension-api.sessions` :86–96, Antwort `{ sessions: [{ id, status, title? }] }` oder `not-open`); Route `src/main/ipc/routes/extension-api.ts:89–99` listet über `parts.sessions.environmentList`, das native Kennungen über `hiddenSessionIds` (`src/main/sessions/sessions.ts:131–134`) ausblendet; Client `src/shared/extension-api/client.ts:241–250` (`status` sucht in der Liste); Typen `src/shared/extension-api/api.ts:83–100` (`SessionInfo`); native Zusammenfassung `src/main/sessions/native-overview.ts:20–48` (Abbildung des Status :34); `lastRun` in `src/shared/sessions/native-session.ts:31–38`; Doku `docs/erweiterungs-api.md:43` (Zeile `sessions`, sagt heute, native fehlten), `docs/breaking-changes.md`, `docs/ereignisse.md`; Typenpaket `packages/extension-api/types` (neu schreiben mit `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`).

## Abnahmekriterien

- [x] `sessions.list` führt native Sessions beider Anbieter, Claude und Codex, aus dem Register der nativen Sessions, der Umgebung zugeordnet nach derselben Regel wie `environment` in `session.*`. Eine Session einer anderen Umgebung fehlt.
  - Prüfung: critical · Unit-Test der Route mit je einer nativen Claude- und Codex-Session in zwei Umgebungen · manual
  - Beleg: `extensionSessions` in `src/main/ipc/routes/extension-api-sessions.ts` liest `nativeSessions.overview.list(environment)` und `nativeSessions.list(environment)`, beide filtern nach `entry.environment` wie `watchNative` in `session.*`. `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, „führt native Sessions beider Anbieter je Umgebung …“.
- [x] `status` jedes nativen Eintrags nutzt die Wörter der App (`needs-you`, `free`, `running`, `ended`, bei unklarem Ende `unknown`); kein neues Wort in `SESSION_WORDS`.
  - Prüfung: standard · Unit-Test je Wort, gegen `native-overview.ts` · manual
  - Beleg: Status aus der echten Zusammenfassung `nativeOverview` (Fake `nativeRegister` in `tests/fakes/native-entry.ts`), ohne Status `unknown`; `SESSION_WORDS` unverändert. `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, `it.each` „Status … heißt …“ für `free`, `running`, `needs-you`, `ended`, `unknown`.
- [x] Jeder Eintrag, auch der einer CLI-Session, trägt `kind` (`cli` oder `native`) und `provider`; CLI-Einträge haben immer `provider: 'claude'`.
  - Prüfung: standard · Unit-Test der Route und Typtest von `SessionInfo` · manual
  - Beleg: Vertrag `sessionEntry` (`v.variant('kind', …)`, CLI `provider: v.literal('claude')`) in `src/shared/contract/extension-api.ts`; `SessionInfo = CliSessionInfo | NativeSessionInfo` in `src/shared/extension-api/api.ts`, an den Vertrag gebunden über `list: listSessions` in `client.ts` (`tsc -p tsconfig.node.json` grün). `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, „jeder Eintrag trägt kind und provider …“; angepasst `extension-api.test.ts`.
- [x] Native Einträge tragen `title`. Archivierte native Sessions fehlen in der Liste.
  - Prüfung: standard · Unit-Test mit einer archivierten und einer offenen Session · manual
  - Beleg: `title` aus der Zusammenfassung (`entry.title` oder erste Eingabe, wie in der App); `archived` gefiltert. `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, „native Einträge tragen title; archivierte native Sessions fehlen“ (die Zusammenfassung kennt heute kein Archiv für native Sessions, der Test setzt es im Register-Fake). Nur native: CLI-Einträge führen archivierte Sessions wie bisher, so steht es nach dem Review auch in der Doku und in Q17.
- [x] Native Einträge tragen `lastRun: { result, reason? }` mit `result` aus `completed`, `interrupted`, `failed`, `unknown`; `reason` steht nur bei `failed` und ist das Wort aus `nativeReason` unverändert. Kein Text, keine Dauer, keine Zahl (ADR 0027). Eine Session ohne Lauf hat kein `lastRun`.
  - Prüfung: critical · Unit-Test je Ergebnis; Review: kein Inhalt in der Antwort · manual
  - Beleg: `lastRunOf` gibt nur `result` und bei `failed` `reason` (Vertrag: Union, `reason: nativeReason`). `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, `it.each` „lastRun … Grund nur bei failed“ (prüft auch die Schlüssel) und „ohne Lauf kein lastRun …“ (Eintrag genau `id`, `kind`, `provider`, `status`).
- [x] Sessions, die einer Erweiterung gehören (`pluginSessions`, etwa die Inbox), bleiben verborgen; es kommt kein neues Recht dazu.
  - Prüfung: standard · Unit-Test der Route mit einer Session der Erweiterung; Rechtetest unverändert grün · manual
  - Beleg: `ownSessions` aus `contributions.ownSessions` (`extension-api-parts.ts`) filtert CLI und native Einträge. `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, „Sessions einer Erweiterung bleiben verborgen …“; `clients`/`reads` am Eintrag unverändert, `tests/unit/shared/contract` und `tests/unit/main/ipc` grün.
- [x] Eine native Claude-Kennung steht genau einmal in der Liste, als `kind: 'native'`, auch wenn `claude agents` sie zugleich als CLI-Session listet (Q11).
  - Prüfung: critical · Unit-Test mit einer Kennung in beiden Quellen · manual
  - Beleg: CLI-Einträge mit einer Kennung aus dem Register fallen weg (zusätzlich zu `hiddenSessionIds` in `sessions.ts`). `tests/unit/main/ipc/routes/extension-api-sessions.test.ts`, „eine native Claude-Kennung, die auch claude agents listet, steht genau einmal da …“.
- [x] `client.sessions.status(id)` antwortet für eine native Kennung mit ihrem Status, nicht mit `unknown`; für eine unbekannte Kennung bleibt es `unknown`.
  - Prüfung: standard · Unit-Test des Clients · manual
  - Beleg: `tests/unit/shared/extension-api/client.test.ts`, „Sessions: status einer nativen Kennung kommt aus der Liste …“; über den Router im Rundlauf (nächstes Kriterium).
- [x] Der Weg läuft über den echten Router: Anfrage `extension-api.sessions` mit einer nativen Session im Register liefert den Eintrag samt `lastRun`.
  - Prüfung: standard · Rundlauf-Test über den echten Router (neben `events-round-trip.test.ts`) · manual
  - Beleg: `tests/unit/main/ipc/extension-api-sessions-round-trip.test.ts`: `createExtensionApi` auf `createApi` über Rahmen und MessagePort, `router.serve` mit `routeExtensionApi`; liefert den nativen Eintrag samt `lastRun: { result: 'failed', reason: 'connection-lost' }`, `status` = `ended`.
- [x] Doku: `docs/erweiterungs-api.md` (Zeile `sessions`) sagt nicht mehr, native Sessions fehlten, und nennt die neuen Felder; `docs/breaking-changes.md` hat den Eintrag (additiv, Weg: keiner nötig); `docs/ereignisse.md`: Verweise auf „Grund nur in der App“ sind berichtigt; das Typenpaket ist neu geschrieben; der Text von `describe_api`, falls er Felder der Sitzungen nennt, ebenso.
  - Prüfung: standard · `typenpaket.test.ts` und die Doku-Tests grün; `grep` nach „nur in der App“ ohne Treffer in den genannten Dateien · manual
  - Beleg: `docs/erweiterungs-api.md` Zeile `sessions`, neuer Eintrag in `docs/breaking-changes.md` (und der von 03 berichtigt), `docs/ereignisse.md` Zeile `session.run-finished`, `describe_api`-Text in `src/shared/extension-tools/api-surface.ts`; Typenpaket neu geschrieben (neu: `types/shared/sessions/native-reason.d.ts` für `NativeReason`, nach dem Review aus `native-values.ts` herausgelöst, damit das Paket nur die Liste der Gründe trägt). `typenpaket` grün; `grep` nach „nur in der App“ und „bleibt in der App“ ohne Treffer.
- [x] Eine Journey, die `sessions.list` der Erweiterungs-API schon abdeckt, prüft auch einen nativen Eintrag; gibt es keine, entsteht kein neuer E2E-Fall (Q18).
  - Prüfung: review · Der Schreiber nennt unter `## Comments`, ob es eine solche Journey gibt · manual
  - Beleg: Keine Journey ruft `sessions.list` der Erweiterungs-API; die Treffer unter `tests/e2e/` (`09-agenten-koordinieren`, `12-nichts-verlieren`, `support/nordlicht.mjs`, `eigenschaften/protokoll-und-diagnose`) nutzen `window.minimap.sessions.list` der App. Kein neuer E2E-Fall (Q18).

## Comments

- 2026-12-18: Gebaut auf Branch `docs/native-ereignisse` (PR #116). Neues Modul `src/main/ipc/routes/extension-api-sessions.ts` (`extensionSessions`): CLI-Einträge aus `environmentList`, native aus `nativeSessions.overview.list` (Status, Titel, Archiv wie in der App) und `nativeSessions.list` (Anbieter, `lastRun`); Reihenfolge CLI vor nativ. Verdrahtet in `extension-api-parts.ts` (`nativeSessions`, `contributions.ownSessions`; dafür `ownSessions` im `Pick` von `RouteDependencies.contributions`). Keine Journey deckt `sessions.list` der Erweiterungs-API ab, darum kein E2E. Checks: Unit-Tests `tests/unit/main/{ipc,sessions,app,adapters/extension-tools}`, `tests/unit/shared/{contract,extension-api,extension-tools}` grün (2696 Tests, 5 übersprungen); `tsc -p tsconfig.node.json` ohne Fehler; Web-Seite mit eingegrenzter tsconfig (nur der bekannte Fehler `window.minimap` außerhalb des Umfangs); oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen` (Typ heißt darum `RunOutcome`, nicht `RunResult`), `marken-an-raendern`, `kein-zustand-auf-modulebene`, `ereignisse-des-kerns`, `erweiterungs-host`, `zone-der-erweiterungen` grün; `npm run quality:change -- --base 52213db23` ohne Befund. Nicht gelaufen: `npm run check`, E2E, CI.
- 2026-12-18, nach dem Review: Doku und Q17 nennen nur archivierte *native* Sessions als verborgen, CLI-Einträge führen archivierte wie bisher; Migrationssatz für selbst gebaute `SessionInfo`; `nativeReason` in eigenem Modul `src/shared/sessions/native-reason.ts` (von `native-values.ts` weitergegeben), das Typenpaket trägt nur noch `native-reason.d.ts`; `LastRunInfo` als Union (`reason` genau bei `failed`, Typtest in `client.test.ts`); Test für ein unlesbares Register (`storage`), der für das leere heißt so. Lokal grün: Unit-Tests `tests/unit/main/{ipc,adapters/node-files,mcp-endpoint,sessions}`, `tests/unit/shared/{extension-api,contract,sessions}` (221 Dateien, 2774 Tests, 8 übersprungen), `tsc -p tsconfig.node.json`, Web-Typprüfung der berührten Dateien, oxlint/ESLint/oxfmt, Lint-Tests `typenpaket`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene`, `feste-texte`, `npm run quality:change -- --base 52213db23` ohne neuen Fund.
- 2026-12-18: Die Haken oben warten auf den grünen CI-Lauf des gepushten Commits; bis dahin stehen sie unter Vorbehalt (nicht zurückgenommen).

- 2026-12-18: CI grün auf c30e56fa1 (PR #116, Lauf 50395788299: Unit-Tests, ESLint, Coverage und fallow, E2E Linux 3/3 und weitere Stufen, Windows, macOS). Die Haken stehen damit.
