---
stage: verify
---
# 49: Die Sessionliste folgt über `follow`/`poll`

**What to build:** Die Sessionliste folgt über follow/poll.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 3.3, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; architecture/91, Kriterium 2. **Was:** Das Schicken der Sessionliste (`push`/`pushNow` mit `pushTimer` in `src/main/sessions/sessions.ts`) läuft über `follow` aus `src/shared/util/follow.ts`. Was die Liste anders macht: mehrere Fenster, kein Vergleich, `pushNow` wartet auf das Senden. Der Helfer bekommt dafür höchstens eine Ergänzung (etwa „jetzt senden und warten“), mit Test. Passt die Form nicht ohne neue Abstraktion, hält der Agent an und meldet es. Die Abfrage des Status (`sessions/activity.ts`, sessions/47) bleibt, wie sie ist.

## Abnahmekriterien

- [x] In `src/main/sessions/` kein eigener Zeitgeber für das Schicken der Liste (Suche nach `setTimeout` für `push`).
- [x] Ein Leistungsvertrag mit falscher Uhr zählt die Sendungen je Änderung, vorher und nachher im Ticket.
- [x] Die vorhandenen Tests der Sessionliste und E2E `05-raster-und-terminal` laufen unverändert grün.
- [x] architecture/91 Kriterium 2 ist erfüllt; das Ticket geht mit dieser Welle in die Prüfspalte.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (Branch `pol/sessions-49`), Kriterien nicht abgehakt: `npm run check` lief hier nicht (Regel des Plans, andere Agenten auf der Maschine).
  - **Änderung:** In `src/main/sessions/sessions.ts` ersetzt `follow` (`lists`) die eigene Schleife: `pushTimer`, `pushing`, `changedAgain`, `startPush` und `push` sind weg. `readListState` liest den Stand aller offenen Fenster samt Startseite (Zähler `revision` wie bisher vor dem Lesen vergeben, architecture/82), `sendListState` schickt ihn; `same: () => false` (kein Vergleich), `collectMs` bleibt 250 ms, ein Wurf geht wie bisher ins Protokoll („Sessions neu lesen“). `schedulePush` ist `lists.touch()`, `dispose` ruft `lists.close()`, `pushNow` macht die Liste ungültig und wartet auf `lists.now()`.
  - **Die eine Ergänzung an `follow`:** `now(): Promise<void>` in `src/shared/util/follow.ts`: wartet ein laufendes Lesen ab, verwirft gesammelte Meldungen (dieses Lesen deckt sie ab), liest ohne Sammelzeit und endet mit dem Melden. Dafür ist `reading` jetzt das Promise des laufenden Lesens statt eines Wahrheitswerts. Test in `tests/unit/shared/util/follow.test.ts` („now wartet ein laufendes Lesen ab …“). `refresh` und die übrigen Nutzer sind unverändert.
  - **Zahlen** (Leistungsvertrag `tests/unit/main/sessions/sessions.test.ts`, „Leistungsvertrag: Sendungen der Sessionliste je Änderung“, falsche Uhr; zuerst gegen den alten Code geschrieben und dort grün, dann unverändert gegen den neuen): zehn Änderungen in 100 ms: vorher 1, nachher 1 Sendung. Alle 50 ms eine Änderung über 2 s: vorher 8, nachher 8. Fünf Änderungen während eines Lesens von 1 s: vorher 2, nachher 2 (eine danach). `pushNow` nach einer gesammelten Änderung: vorher 1, nachher 1. `pushNow` während eines Lesens: wartet es ab, endet mit der eigenen (zweiten) Sendung, danach keine weitere: vorher wie nachher. Eigene Schleifen zum Schicken eines Stands (Messlatte): vorher 1, nachher 0.
  - **Kriterium 1:** `grep -n setTimeout src/main/sessions/*.ts` findet nur noch `metadataTimer` (Titel aus dem SDK nachziehen, `sessions.ts`), die Status-Abfrage (`activity.ts`, unverändert) und `pause` in `actions.ts`; keinen Zeitgeber fürs Schicken.
  - **Kriterium 2:** siehe Zahlen.
  - **Kriterium 3:** Die vier vorhandenen Tests in `sessions.test.ts` laufen ohne inhaltliche Änderung grün (der Helfer `sessionsWithFakes` bekam einen optionalen zweiten Parameter für ein langsames `listSessions`); dazu `tests/unit/main/sessions`, `tests/unit/main/quit`, `tests/unit/main/ipc/routes/sessions.test.ts`. E2E `05-raster-und-terminal`: siehe unten.
  - **Kriterium 4:** architecture/91 Kriterium 2: Die Schleife steht einmal; das Rezept `docs/howto/beobachtetes-ding.md` nennt die Sessionliste und `now()`. Die Prüfspalte für beide Tickets setzt der Orchestrator.
  - **Abweichungen:** Gelesen wird jetzt erst für alle Fenster, dann geschickt (vorher abwechselnd je Fenster); ein Fenster, das dazwischen zugeht, wird beim Schicken übersprungen wie vorher. Nach `dispose` meldet ein laufendes Lesen nichts mehr (vorher schickte es noch), und `pushNow` nach `dispose` liest nicht mehr.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run check:fast` (12 Dateien, 133 Tests grün), `npx vitest run --project node tests/unit/main/sessions tests/unit/shared/util/follow.test.ts tests/unit/main/quit tests/unit/main/ipc/routes/sessions.test.ts` (grün), E2E `05-raster-und-terminal` allein (`MINIMAP_E2E_GREP=05-raster-und-terminal npm run test:e2e -- --stage=fake`: 15 von 15 bestanden), `npm run quality:change -- --base feature/fundament` (keine Befunde in den 7 geänderten Dateien; CRAP ohne Abdeckung geschätzt).
  - **Nicht geprüft:** `npm run check` (Abdeckung, Budget), die übrige E2E-Suite, die App von Hand (Sessionliste in mehreren Fenstern, Startseite), Windows und macOS.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
