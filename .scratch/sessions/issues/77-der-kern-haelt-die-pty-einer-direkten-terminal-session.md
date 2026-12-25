# 77: Der Kern hält die PTY einer direkten Terminal-Session

**What to build:** Die PTY einer direkten Terminal-Session (der Agent läuft selbst in der PTY: Gemini über `directCommand`, Codex als Shell mit `agent`) gehört der Umgebung im Kern statt dem Bereich eines Fensters; die Session läuft ohne Fenster weiter, und ein Fenster hängt sich wieder an.

**Type:** task

**Blocked by:** 69, 71, 74

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 2, 75, 92, 100, 117, 177

**Anforderungen:** A8, A9, A24, A25

Heute gilt „ein Terminal endet mit dem Bereich seines Fensters, kein PTY ohne Besitzer“ (`src/main/terminal/CLAUDE.md`); eine Shell und ein direktes Terminal überstehen nur das Neuladen (`away`, `hold`, `replay`, `heldDirect` in `src/main/terminal/terminals.ts`, nur für dasselbe Fenster). Dieses Ticket verlängert diesen Weg: Besitzer der PTY wird die Umgebung im Kern. Eine Terminal-Session von Claude Code hält schon der Hintergrunddienst des Anbieters; die PTY des Fensters ist dort nur `claude attach` und bleibt fensterprivat. Die PTY lebt im Prozess des Kerns, es gibt keinen abgelösten Terminal-Dienst (E2). Betroffene Stellen: `src/shared/terminal/terminal-lifecycle*.ts`, `src/shared/sessions/session-access.ts`, beide Fixtures, `src/main/terminal/terminals.ts`, `terminal-runtime.ts`, `terminal-replay.ts`, `src/main/ipc/routes/terminal.ts`. Die Seite des Fensters (Liste, Anhängen im Renderer, Rückfragen beim Schließen) baut 78, den Start ohne Fenster 79.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`; #358 baut den Blick eines Geräts auf den Bildschirm eines Terminals neu (`src/main/remote-control/terminal.ts`).

## Abnahmekriterien

- [ ] Endet der Bereich des Fensters, das eine direkte Terminal-Session zeigt (Schließen, Absturz, Neuladen), läuft ihr Prozess weiter: Die PTY liest weiter, die Ausgabe geht in den Puffer (`terminal-replay.ts`), und die Frist `RECONNECT_WITHIN_MS` gilt für sie nicht mehr. Den Fall entscheidet `next` in `src/shared/terminal/terminal-lifecycle.ts`; es gibt keinen zweiten Ausführer neben `createTerminals`.
  - Prüfung: critical · Neue Fälle in `fixtures/terminal-lifecycle/cases.json` und `fixtures/session-access/cases.json`; Test in `tests/unit/main/terminal/`: Fenster schließt, Prozess lebt, Ausgabe im Puffer · manual
- [ ] Der Eintrag im Register trägt für sie `holder: 'core'` und ohne Fenster `lifecycle: 'detached'`; `sessions.list` zeigt sie auch ohne Fenster. Nach einem Absturz des Kerns meldet das Backend sie als beendet oder, wenn ihr Prozess nicht nachweislich beendet ist, als `unclear` (74).
  - Prüfung: critical · Test im Zusammenbau: Fenster schließen, Eintrag lesen; Test mit einem überlebenden Prozess aus `tests/fakes/` · manual
- [ ] Jedes Fenster, das die Umgebung zeigt, hängt sich über `terminal.attach` wieder an: Es bekommt zuerst die gehaltene Ausgabe (Wirkung `replay`), dann die laufende. Kein zweiter Prozess startet, und die Eingabe ruht, bis ein Fenster angehängt ist.
  - Prüfung: standard · Test in `tests/unit/main/terminal/`: schließen, eine zweite Verbindung hängt an, Ausgabe ohne Lücke · manual
- [ ] Zu jeder Zeit schreibt höchstens eine Verbindung in die PTY: Über ein zweites Fenster entscheidet `nextAccess` wie bei jeder Session, die ein anderes Fenster zeigt; Eingabe und Größe kommen nie von zwei Fenstern. `minimap-agent` und `external` bekommen keinen Weg in die PTY (E92).
  - Prüfung: critical · Neue Fälle in `fixtures/session-access/cases.json`; Test mit zwei Fenstern · manual
- [ ] Der Kern greift nicht in die Session ein (A8): Ohne Fenster tippt er nichts, ändert die Größe nicht und beendet sie nicht von selbst. Befehlszeile, Umgebungsvariablen und Art des Prozessbaums der PTY bleiben, wie sie beim Start waren.
  - Prüfung: critical · Test: kein `write`, `resize` oder `kill` am `PtyHandle`, solange kein Fenster angehängt ist · manual
- [ ] Die Session endet durch ihr eigenes Ende, durch das Schließen ihres Terminals im Fenster wie heute, durch `sessions.end` oder mit dem Kern. Solange sie läuft, lebt der Kern (Abschnitt „Prozess und Headless“ des Plans, Lebensdauer); endet er, endet ihr Prozessbaum nach den Zusagen des PTY-Ports (`shutdown`), und der Eintrag trägt einen Grund aus der geschlossenen Menge.
  - Prüfung: critical · Test: letztes Fenster schließt, Kern und Prozess leben; Kern endet, kein Prozess bleibt (`tests/pty/`) · manual
- [ ] System-Shells (`shell.open`), `claude attach` und Start-Terminals enden weiter mit dem Bereich ihres Fensters (E117). `src/main/terminal/CLAUDE.md`, `docs/howto/neue-art-von-terminal.md` und ein Nachtrag zu ADR `0026-ein-terminal-modell` beschreiben den neuen Besitz.
  - Prüfung: standard · Die bestehenden Fälle beider Fixtures laufen unverändert; Dokumente im Diff · manual

## Comments
