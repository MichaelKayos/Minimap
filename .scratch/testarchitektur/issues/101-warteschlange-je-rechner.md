---
stage: verify
---

# 101: Schwere Prüfungen teilen sich den Rechner

**What to build:** Schwere Befehle aller Sessions eines Rechners warten aufeinander, bis genug Speicher frei ist; auf kleinen Rechnern laufen ihre Schritte nacheinander.

**Type:** task

**Blocked by:** infrastructure/31

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md)

**Anforderungen:** A7

Betrifft `check:fast`, `check:push`, `check`, `test:e2e*`, `build:*`, `quality:change` und `test:mutation`. Die Worktrees liegen in verschiedenen Ordnern, darum liegt der Stand im Benutzerordner. In der CI ist die Warteschlange aus.

## Abnahmekriterien

- [x] Zwei Sessions in verschiedenen Worktrees starten `check:fast`; reicht der Speicher nicht für beide, wartet die zweite und nennt, worauf
  - Prüfung: standard · Test mit zwei Prozessen · manual
  - Beleg: test · `tests/unit/scripts/machine-queue.test.ts` mit zwei Prozessen; echt: `quality:change` wartete auf `check:push` und nannte Ordner und Prozess · 1f55e88a3
- [x] Endet ein Prozess hart, ist sein Anteil frei, ohne Eingriff von Hand
  - Prüfung: critical · Test beendet den Prozess · manual
  - Beleg: test · `tests/unit/scripts/machine-queue.test.ts`, `SIGKILL` auf den Inhaber · 1f55e88a3
- [x] Ein Befehl, der einen anderen startet, wartet nicht auf sich selbst
  - Prüfung: standard · Test mit verschachteltem Aufruf · manual
  - Beleg: test · `tests/unit/scripts/machine-queue.test.ts`, verschachtelter Aufruf; echt: `check:push` mit `npm run build` · 1f55e88a3
- [ ] Bei höchstens 12 GB Speicher laufen die Schritte nacheinander mit einem Worker; `vue-tsc` steht als „übersprungen, prüft die CI“ da, nicht als bestanden
  - Prüfung: standard · Test des Plans, Lauf auf einem Rechner mit 8 GB · manual
- [ ] Sechs gleichzeitige `check:fast` auf dem Rechner mit 64 GB enden ohne gerissene Frist
  - Prüfung: standard · Messung unter Comments · manual
- [x] Die Warteschlange lässt sich je Aufruf abschalten
  - Prüfung: standard · Umgebungsvariable, in `AGENTS.md` genannt · manual
  - Beleg: test · `MINIMAP_WARTESCHLANGE=aus`, `tests/unit/scripts/machine-queue.test.ts`; steht in `AGENTS.md` · 1f55e88a3

## Comments

**Umgesetzt (23.12.2026):** `scripts/lib/machine-queue.mjs`, gestartet über `scripts/quality/schwer.mjs` (`check:fast`, `check:push`, `check`, `quality:change`, `build`, `build:e2e`, `test:mutation`) und in `tests/e2e/run.mjs` und `parallel.mjs`.

- Abweichung vom Plan: Das Budget zählt neben dem Speicher auch die Kerne. `check:fast` neben `quality:change` riss sechs Fristen bei 27 GB freiem Speicher.
- Der Bedarf je Befehl (`NEEDS`) ist geschätzt, nicht gemessen.
- In `build:win`, `build:mac` und `build:linux` stellt sich der Teil `npm run build` an, electron-builder danach nicht. Ein direktes `npx vitest run` und `npm run typecheck` stellen sich nicht an.
- Endet der Inhaber hart, laufen seine Kindprozesse unter Windows weiter, ohne Anteil.

**Offen:**

- Kleiner Rechner: Plan getestet und mit `MINIMAP_KLEINER_RECHNER=1 npm run typecheck` hier gefahren (nacheinander, `vue-tsc` als übersprungen gemeldet). Der Lauf auf einem Rechner mit 8 GB fehlt.
- Sechs gleichzeitige `check:fast`, gemessen am 23.12.2026 in sechs Worktrees, nicht erfüllt: Einer endete fehlerfrei, vier rissen zusammen acht Fristen, einer brach beim Start ab (`EPERM`, siehe unten). Höchstens zwei liefen zugleich, gesamt 2330 s, mindestens 5,8 GB frei. Die Messung trennt die Ursachen nicht: Andere Sessions ohne Warteschlange lasteten die CPU vorher zu 89 %, nachher zu 100 % aus, und auch der letzte Lauf, zuletzt allein, riss drei Fristen. Zu wiederholen, wenn alle Worktrees diesen Stand haben.
- Behoben: Las ein anderer Befehl die Marke, scheiterte unter Windows das Umbenennen, und der Befehl brach ab. `whileLocked` versucht es erneut; gelingt es nicht, läuft der Befehl ohne Warteschlange.

**2026-12-23.** Ins Nachprüfen: Offen sind der Lauf auf einem Rechner mit 8 GB und der Lasttest mit sechs `check:fast`, der bisher scheiterte. Er wird wiederholt, wenn alle Worktrees diesen Stand haben.
