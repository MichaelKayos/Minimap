---
stage: verify
---

# 80: E2E „Erweiterung mit laufender Arbeit abschalten“ scheitert nach Job 13

**What to build:** Der E2E-Fall `16 › Erweiterung mit laufender Arbeit abschalten` scheitert, wenn er in einem Lauf nach Job 13 kommt; allein läuft er grün. Er scheitert auch auf `main` (beobachtet bei den lokalen Läufen zu PR #114). Ursache finden und beheben.

**Type:** bug

**Status:** ready-for-agent

Verdacht: Die Journey 13 hinterlässt Zustand (Fenster, Sessions, Erweiterungen, Profil), den 16 erbt. Nachstellen: `node tests/e2e/run.mjs --files=13,16` nach `npm run build:e2e`; Regeln dazu in `docs/e2e-teststrategie.md` und `docs/howto/e2e-journey.md`.

## Abnahmekriterien

- [x] Die Ursache ist gefunden und unter `## Comments` beschrieben (Journey, die Zustand hinterlässt, oder Zustand der App, der durchsickert).
  - Prüfung: review · Beschreibung mit dem Beleg aus einem roten Lauf · manual
  - Beleg: „Ursache“ unter `## Comments`, mit Inhalt von `inbox-roots/` und dem Grund `damaged` aus roten Läufen.
- [x] Sie ist behoben, in der Journey (Isolation) oder in der App (Zustand, der nicht durchsickern darf), ohne den Fall zu lockern.
  - Prüfung: standard · Diff; der Fall prüft weiter dieselbe Eigenschaft · manual
  - Beleg: Commit bcc0700e3 (ersetzt `forgetInbox()` aus addda8843 und c185c6ce0) ändert nur `tests/e2e/support/start-state.mjs` (`keepInboxState()`) und die Hooks in `tests/e2e/jobs/13-aenderungen-nachvollziehen/ausgangslage.mjs`; `erweiterung-abschalten.e2e.mjs` ist unverändert.
- [x] `node tests/e2e/run.mjs --files=13,16` läuft zweimal hintereinander grün.
  - Prüfung: critical · Ausgabe beider Läufe unter `## Comments` · manual
  - Beleg: „Läufe“ unter `## Comments`, zweimal 13 von 13; nach bcc0700e3 auch in der Reihenfolge des CI-Teils (`--files=09,13,16`, `--files=08,…,17`).
- [x] Es gibt keine neue Quarantäne und keine gelockerte Wartezeit.
  - Prüfung: standard · Diff der Quarantäneliste und der Zeitgrenzen · manual
  - Beleg: `git diff ce88c595e..bcc0700e3 -- tests/e2e` enthält weder `fixme` noch `timeout`.

## Comments

- 2026-12-18, Ursache: Zustand der Inbox im Testprofil, den Job 13 hinterlässt. Job 13 macht Nordlicht mit `makeRepo()` zum Repo (`.git/HEAD`). Die Git-Leiste öffnet die rechte Seitenleiste, deren Prüfchat die Inbox fragt (`reviewRoot` → `resolveInboxRoot`). Dabei legt die App im Profil die Bindung `inbox-roots/<sha256(Pfad)>` an, mit `git: true` und der Inode des `.git`-Ordners als Identität (`bind` in `src/main/adapters/app-data/inbox-host.ts`), dazu ein Checkpoint-Journal mit dieser Kennung (`inbox-checkpoint/agent-inbox/<sha256>.jsonl`). Der `afterEach` von Job 13 löscht `.git`, die Bindung bleibt. Danach ist Nordlicht kein Repo mehr, `bind` erwartet `git: false` und die Inode des Ordners und gibt `conflict` zurück, für den Rest des Laufs (die Bindung übersteht den Neustart im ersten Fall von `erweiterung-abschalten`). Job 16 ist der erste danach, der die Inbox wirklich braucht.
  - Beleg aus dem roten Lauf (`--files=jobs/13-aenderungen-nachvollziehen/commit,jobs/16-minimap-einstellen/erweiterung-abschalten`, rot wie `--files=13,16`): vor dem Fall stand in `profile/inbox-roots/0b1a…` `{"git":true,"identity":"2050:44967777",…}`, Nordlicht ohne `.git` hatte `2050:44967537`. Die Seite zeigte „Prüfchat nicht verfügbar“ und „Ansicht konnte nicht gespeichert werden“, „Rollen prüfen“ fehlte (Timeout nach 10 s).
  - Nur die Bindung zu löschen genügte nicht: Die App legte eine neue Bindung mit neuer Kennung an, das alte Checkpoint-Journal trug aber die alte. „Senden“ in „Neue Unterhaltung“ zeigte „Änderung nicht gespeichert“; `coordinator.publish` antwortete `damaged` (`previousCheckpoint` in `src/main/agent-inbox/checkpoint.ts`: `inboxId !== root.id`). Belegt mit kurzzeitigem Protokoll in `human-post.ts` (wieder entfernt).
  - Allein lief `--files=16` grün (10 von 10): Ohne Job 13 bindet die Inbox Nordlicht nur als Ordner ohne Repo.
- 2026-12-18, Behebung (Isolation in der Journey): `forgetInbox()` in `tests/e2e/support/start-state.mjs` löscht für den echten Pfad von Nordlicht die Checkpoint-, Veröffentlichungs- und Claims-Journale, deren Marken unter `inbox-identities/` und zuletzt die Bindung. Der `afterEach` von Job 13 ruft es nach dem Löschen von `.git`. Der Fall in Job 16 ist unverändert.
- 2026-12-18, Läufe nach `npm run build:e2e` (Linux, seriell):
  - `node tests/e2e/run.mjs --files=13,16`, Lauf 1: `13 passed (33.7s)`, „E2E (fake) abgeschlossen: 13 Fälle gelistet, 13 bestanden, 0 fehlen, 0 nicht gelaufen, 0 übersprungen, 0 gescheitert, 0 in Quarantäne.“
  - Lauf 2: `13 passed (34.0s)`, dieselbe Zeile.
  - Vorher rot: `1 failed, 12 passed (42.6s)`, gescheitert `16 › … Eine Erweiterung mit laufender Arbeit abschalten › Laufen Turns der Inbox, …` im Schritt „Ein Turn der Inbox läuft“.
  - oxlint, ESLint und oxfmt auf beiden Dateien ohne Befund; `npm run quality:change -- --base 52213db23`: „No introduced issues“. Kein App-Code geändert. Der CI-Lauf des Commits steht aus (Push durch die Koordination).
- 2026-12-18, offen, nicht in diesem Ticket: In der App bleibt die Inbox für einen Ordner gesperrt, sobald er aufhört, ein Repo zu sein, oder sein `.git`-Ordner neu angelegt wird (`rm -rf .git && git init`, neu klonen): `bind` meldet `conflict`, ohne Weg zurück in der Oberfläche. Ob das so gewollt ist (Schutz gegen einen untergeschobenen `.git`-Ordner), ist eine Frage für den Bereich agent-inbox. Job 08 legt `.git` ebenfalls an und löscht es; dort fragt die Inbox nach heutigem Stand nicht, sonst bräuchte sein `afterEach` dasselbe. Auf `origin/main` nicht eigens nachgestellt; der Mechanismus hängt nicht an den neuen Arbeiten dieses Branches.
- 2026-12-18: Der offene Punkt oben steht jetzt als Triage-Ticket [agent-inbox/49](../../agent-inbox/issues/49-bindung-nach-neuem-git-ordner-gesperrt.md) (`needs-triage`): gewollter Schutz oder Weg zurück mit Bestätigung, samt dem alten Checkpoint-Journal (`damaged`).
- 2026-12-18, nach dem Review: `forgetInbox()` liest jetzt `inbox-roots/` und entfernt jede Bindung, deren gespeichertes `root` der echte Pfad von Nordlicht ist (auch Bindungen eines Worktrees oder Unterordners als `context`), samt Journalen und Marken zu `root` und jedem `context`; die Namen kommen aus den gelesenen Bindungen statt aus einem nachgerechneten Hash. Es gibt die entfernten Bindungen zurück; mit `{ required: true }` scheitert es laut, wenn keine da war. Der `afterEach` von Job 13 setzt `required` nicht: Er weiß nicht sicher, dass jeder Fall die Inbox fragt (die Bindung entsteht nebenbei über den Prüfchat), und ein Fehler im `afterEach` würde den eigentlichen Fehlschlag eines Falls verdecken. Job 16 unverändert, kein App-Code geändert, darum kein neues `npm run build:e2e`.
  - Lauf `node tests/e2e/run.mjs --files=13,16` (Linux, seriell, Build von 22:05): `13 passed (33.6s)`, „E2E (fake) abgeschlossen: 13 Fälle gelistet, 13 bestanden, 0 fehlen, 0 nicht gelaufen, 0 übersprungen, 0 gescheitert, 0 in Quarantäne.“ Mit einem vorübergehenden Protokoll im `afterEach` (nicht eingecheckt) entfernte jeder der drei Fälle von Job 13 genau eine Bindung (`profile/inbox-roots/0988f594…`).
- 2026-12-18: Die Haken oben warten auf den grünen CI-Lauf des gepushten Commits; bis dahin stehen sie unter Vorbehalt (nicht zurückgenommen).
- 2026-12-18, CI rot mit `forgetInbox()`: Lauf 50391500120 (Commit ace0a7bea), Job „E2E (Linux) / Electron (3/3)“ mit den Jobs 08 bis 17 in dieser Reihenfolge: `✘ 53 tests/e2e/jobs/16-minimap-einstellen/erweiterung-abschalten.e2e.mjs:83:5 › … Eine Erweiterung mit laufender Arbeit abschalten › Laufen Turns der Inbox, …`, Schritt „Ein Turn der Inbox läuft“: `expect(locator).toContainText(expected) failed`, `Locator: getByRole('button', { name: /^an E2E Abschalten/ }).first()`, `Expected substring: "in Arbeit"`, `Timeout: 10000ms`, `element(s) not found` (`erweiterung-abschalten.e2e.mjs:95`); „68 Fälle gelistet, 67 bestanden, …, 1 gescheitert“. Allein wiederholt grün. Der Lauf davor (50372708093, ohne `forgetInbox()`, derselbe Teil) war grün.
  - Ursache: `forgetInbox()` selbst, sobald Job 09 vor Job 13 läuft. Lokal nachgestellt mit `node tests/e2e/run.mjs --files=09,13,16` (rot wie in der CI, `1 failed, 27 passed`). Ein vorübergehendes Protokoll im `afterEach` von Job 13 (nicht eingecheckt) zeigte: Job 09 hatte Nordlicht schon als Ordner gebunden, `{"git":false,"identity":"2050:44976092","id":"04902512-…"}`; Job 13 band nicht neu als Repo, die Bindung passte nach dem Löschen von `.git` also wieder. `forgetInbox()` entfernte sie trotzdem, die App band Nordlicht in jedem Fall von Job 13 mit neuer Kennung (`3e7d573d-…`, `197aac5e-…`). Übrig blieben Stand der alten Kennung, den `forgetInbox()` nicht kennt: das Journal der Zustellungen `agent-inbox/<sha256>.jsonl`, die freigegebenen Rollen `inbox-roles-04902512-….json` und `inbox-owners/04902512-…/`. In Job 16 kam „Senden“ darum nicht bis zur Zustellung. Mit Job 13 vor jeder Inbox-Nutzung (`--files=13,16`) entsteht dagegen die Repo-Bindung aus der Ursache oben.
  - Behebung (Isolation, Stand vorher statt Wissen über den Aufbau): `keepInboxState()` in `tests/e2e/support/start-state.mjs` liest im `beforeEach` von Job 13 alle Inbox-Dateien des Profils (`inbox-…` und `agent-inbox/`) mit Inhalt; der `afterEach` stellt nach dem Löschen von `.git` genau diesen Stand her: neue Dateien und Ordner gehen, geänderte oder fehlende kommen zurück, unveränderte bleiben unberührt. Eine Bindung von davor bleibt so mit allen Journalen ihrer Kennung; eine Repo-Bindung aus dem Fall geht samt ihren Journalen. `forgetInbox()` ist entfernt. Job 16 unverändert, kein App-Code geändert, keine Quarantäne, keine Wartezeit geändert.
  - Läufe nach `npm run build:e2e` (Linux, seriell): `--files=09,13,16` „28 Fälle gelistet, 28 bestanden, … 0 gescheitert, 0 in Quarantäne.“ (`28 passed (1.5m)`); `--files=13,16` „13 Fälle gelistet, 13 bestanden, …“ (`13 passed (34.3s)`); `--files=08,09,10,11,12,13,14,15,16,17` (Reihenfolge des CI-Teils) „81 Fälle gelistet, 81 bestanden, … 0 gescheitert“ (`81 passed (4.3m)`); danach noch einmal `--files=13,16`: `13 passed (32.9s)`.
  - oxlint, ESLint und oxfmt auf beiden Dateien ohne Befund; `npm run quality:change -- --base 52213db23`: „No introduced issues in 79 changed files“. Die Haken warten auf den grünen CI-Lauf von bcc0700e3.

- 2026-12-18: CI grün auf c30e56fa1 (PR #116, Lauf 50395788299: Unit-Tests, ESLint, Coverage und fallow, E2E Linux 3/3 und weitere Stufen, Windows, macOS). Die Haken stehen damit.
