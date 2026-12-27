---
stage: verify
---

# 06: Sandbox-Projekte nach einem Absturz aufräumen

**What to build:** Beim Start findet Minimap Sandboxes, die keine laufende Instanz hält, löscht unveränderte still und zeigt geänderte als „Verwaist“ und verweigerte als „Nicht gelöscht“ auf der Startseite.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 11, 12, 14, 19, 25; Clickdummy-Zustände `verwaist`, `loeschen`; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Blocked by:** 03, 04, 05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Beim Start liest Minimap den Sandbox-Ordner des eigenen Profils; eine Sandbox gilt als nicht gehalten, wenn keine laufende Instanz ihre Sperre hält (Sperre je Instanz, nicht nur die Prozessnummer)
  - Prüfung: critical · Test: eine zweite Instanz eines anderen Profils fasst die Sandboxes des ersten nicht an; eine Sperre einer laufenden Instanz bleibt respektiert · manual
  - Beleg: test · instance-lock.test.ts, orphans.test.ts „fasst nichts an, solange eine andere Instanz die Sperre hält“; CI grün · 0ac53a834
- [x] Unveränderte, nicht gehaltene Sandboxes und Reste `.loeschen-<id>` löscht Minimap still über den Baustein aus 04
  - Prüfung: standard · Unit-Test mit Fake-Dateisystem · manual
  - Beleg: test · orphans.test.ts „beim Start“, E2E sandbox-aufraeumen; CI grün · 0ac53a834
- [x] Geänderte stehen zuerst in „Zuletzt geöffnet“ mit „Verwaist“ (Farbe und Wort von „braucht dich“), „Behalten …“ (05) und „Löschen“; „Löschen“ fragt mit Name, Änderungen und Worktrees
  - Prüfung: review · Komponententest; Screenshot wie Clickdummy-Zustand `verwaist` · studio
  - Beleg: test · StartPage.orphans.test.ts, E2E sandbox-aufraeumen; CI grün · 0ac53a834
  - Beleg: manuell · laufende Dev-App unter Windows, 2026-12-23: nach hartem Abschuss der Dev-App steht die geänderte als „Verwaist · 3 Änderungen“ da; „Löschen“ entfernt sie
- [x] Trägt die Markierung `notDeleted` (aus 04), heißt die Karte „Nicht gelöscht“; „Löschen“ ist aus, solange ein fremder Schreiber darin läuft
  - Prüfung: critical · Test mit Fake eines fremden Prozesses · manual
  - Beleg: test · orphans.test.ts „heißt nach einem gescheiterten Löschen ‚Nicht gelöscht‘“, StartPage.orphans.test.ts „sperrt ‚Löschen‘“; CI grün · 0ac53a834

## Comments

- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 4 (d5a297e7e bis 57f8502e4), Prüfung am Ende. Offen bis dahin: echter Absturz mit laufender Session, „Behalten …“ mit dem echten Ordnerdialog, die Karte unter 560 px.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. Ein Absturz mit laufender Session ist nicht von Hand geprüft.
