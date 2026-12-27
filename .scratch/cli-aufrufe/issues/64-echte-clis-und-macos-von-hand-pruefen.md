---
stage: ready
---

# 64: Echte CLIs und macOS von Hand prüfen

**What to build:** Die Wege, die in PR #334 nur mit Attrappen oder in der CI geprüft sind, laufen einmal mit echten Programmen und echter Anmeldung.

**Type:** task

**Status:** ready-for-human

Übrig aus der Prüfung von 45 bis 56. Ein Fehler wird ein eigenes Bug-Ticket.

## Abnahmekriterien

- [ ] Claude und Codex unter Windows: je ein Chat mit zwei Nachrichten und ein Terminal, mit echter Antwort; im Terminal von Codex stimmen Farben und Links.
  - Prüfung: standard · Lauf von Hand · manual
- [ ] Antigravity mit echtem `agy`: ein Turn, ein Abbruch ohne übrigen Kindprozess, ein Start über `agy.cmd`.
  - Prüfung: standard · Lauf von Hand · manual
- [ ] macOS: Start der App aus dem Finder, Claude nach dem Start der App installiert, Claude als Alias, `agy` mit dem `PATH` der Login-Shell.
  - Prüfung: standard · Lauf von Hand · manual
- [ ] Claude hinter einem Umschalter (Volta, asdf oder mise): Nach dem Wechsel der Version zeigen die Einstellungen nach spätestens 5 Minuten die neue.
  - Prüfung: standard · Lauf von Hand · manual
- [ ] Autopilot: Eine freigegebene Entscheidung, die an einem unbekannten Flag auf `claude.background-answer` scheitert, nennt „Flag unbekannt“ neben „braucht dich“.
  - Prüfung: standard · Lauf von Hand · manual

## Comments

2026-12-24 (Prüfung mit echten Programmen, Claude): Claude Code 2.1.355 mit Haiku 5.5, codex-cli 0.175.0 mit `gpt-6-luna`, Windows 11, Stand `55827835a`. Kein Kriterium ist ganz erfüllt, darum keins abgehakt.

- **Claude und Codex unter Windows:** drei von vier Teilen bestanden. Claude im Chat mit zwei Nachrichten, Claude im Terminal und Codex im Terminal gaben echte Antworten; bei Codex stimmen Farben, und Links sind unterstrichen (nicht angeklickt). Offen: Codex im Chat, er braucht die Anmeldung von Minimap bei ChatGPT im Browser durch den Nutzer.
- **Antigravity:** nicht geprüft, `agy` ist nicht installiert.
- **macOS:** nicht geprüft, der Rechner läuft unter Windows.
- **Umschalter:** nicht geprüft, weder Volta noch asdf noch mise ist installiert.
- **Autopilot, unbekanntes Flag:** **nicht bestanden.** Mit dem Zusatzargument `--gibt-es-nicht` auf `claude.background-answer` stand der Lauf nach etwa 5 min auf „braucht dich“, ohne „Flag unbekannt“.

**Fehler C:** Auch das Anhalten (`claude stop`) läuft über `claude.background-answer`. Das Flag sperrt schon den Stopp (aus dem Code gelesen; gesehen ist, dass die Session nicht stoppte und ohne das Flag sofort), und `src/main/ipc/plugins/inbox/autopilot.ts:140` macht aus dem Grund ein `false`. Nach drei Versuchen endet der Lauf in `src/main/agent-inbox/autopilot-decisions.ts:156` als `uncertain` ohne `failure`. Der Grund erschiene nur, wenn erst das Fortsetzen scheitert. Vorschlag: `stop` gibt den Grund weiter, und der Koordinator speichert ihn als `failure`.

Davor steht Fehler B (agent-inbox/13): Der Lauf hielt erst an, nachdem ein weiterer Zug die Session auf *frei* brachte.

- 2026-12-25 · Fehler aus der Prüfung mit echtem Claude: B in [agent-inbox/62](../../agent-inbox/issues/62-antwort-erreicht-die-echte-session-nicht.md), C in [65](65-grund-beim-anhalten-geht-verloren.md), A in [native-pull-requests/26](../../native-pull-requests/issues/26-persoenliche-kopie-bei-worktree-konfiguration.md).
