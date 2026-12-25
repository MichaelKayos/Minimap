# 13: Abnahme mit echten Konten

**What to build:** Der Nutzer prüft im gebauten Paket mit drei Claude-Konten, Codex und Ollama unter Linux, ob Verwaltung, Wahl und Limits so wirken wie entworfen.

**Type:** review

**Blocked by:** 03, 06, 07, 08, 10, 11, 14, 15

**Status:** ready-for-human

**Plan:** [Entwurf](../specs/konten.md) Q1 bis Q19, D29 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [ ] Drei Claude-Konten und ein Codex-Konto lassen sich einmal hinterlegen und danach ohne Um- oder Abmelden gleichzeitig in Sessions desselben Ordners nutzen, als Chat und im Terminal. Jede Claude-Session zeigt ihr Konto (D15).
  - Prüfung: critical · Abnahme unter Linux · manual
- [ ] Eine Session aus einem fremden Terminal mit eigenem `CLAUDE_CONFIG_DIR` erscheint mit ihrem Konto.
  - Prüfung: critical · Abnahme · manual
- [ ] Ein Konto mit API-Zugang startet wie ein Konto mit Abo (D14).
  - Prüfung: critical · Abnahme · manual
- [ ] In einem Projekt mit zwei gewählten Konten startet kein anderes, auch nicht in einem Worktree an einem eigenen Ort (D19, D23).
  - Prüfung: critical · Abnahme · manual
- [ ] Belege enthalten keine Kontokennung, E-Mail, privaten Pfade oder Tokens.
  - Prüfung: critical · Sichtung der Belege · manual

## Comments

2026-12-20: Abnahme mit echten Konten durch den Nutzer.

2026-12-24: Dazu von Hand, weil Tests es nur nachbauen: Anmelden im Browser mit eingefügtem Code, in den Einstellungen und im Startdialog; Schlüsselbund je Ordner unter macOS; Codex-Terminal je System (Liste in [15](15-codex-terminal-auf-allen-systemen.md)); ein echtes Limit im Chat, dabei die Transkriptzeile für [17](17-limit-im-terminal.md) anonymisiert aufheben.

2026-12-24: Umfang nach D29: Linux, nach dem Merge von 21 bis 23. Windows und macOS sind [24](24-abnahme-windows-und-macos.md), das echte Limit samt „kein Kontowechsel, Autopilot wartet“ gehört zu [17](17-limit-im-terminal.md). Was scheitert, wird ein eigenes Bug-Ticket.
