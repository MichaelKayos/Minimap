# 108: Fortsetzen, Anhalten und Klären im Session-Dienst

**What to build:** Ob eine bestehende Session weiterläuft, anhält oder nach einem Absturz wieder frei wird, entscheidet der Session-Dienst für jede Art an einer Stelle.

**Type:** task

**Blocked by:** 107

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2 · Entscheidungen 105, 374, 381, 395, 399

**Anforderungen:** A9, A24, A25

**Oberfläche:** Solange die UX pausiert, nur vorhandene Bausteine; was eine neue Ansicht braucht, parkt mit der Frage.

Heute gibt es je Art eigene Wege: `resumeSession` und `resumeWithPrompt` (`src/main/sessions/resume.ts`), `item.resume`, `stopRunning` (`src/main/quit/stop.ts`), `endNative` und `item.close`. `stopRunning` rufen Fenster, Beenden der App, Katalog, Autopilot, Workflows und Sandbox. Eine unklare Session gibt `confirmLost` (`src/main/providers/ownership.ts`) heute auf einen Klick frei, ohne den alten Prozess zu prüfen.

Den Ablauf beschreibt der Entwurf [Session-Dienst](../../architecture/specs/session-dienst.md), Abschnitte „Zustände“ und „Unklare Sessions, Anhalten und Löschen“. Der Teil aus 85, der den Kern betrifft, liegt hier und in 126. `nextAccess` bleibt der Schiedsrichter für Terminals.

## Abnahmekriterien

- [ ] Fortsetzen (`resume`), Anhalten (`stop`) und Klären (`settle`) sind je eine Methode des Dienstes mit geschlossenen Gründen. In der dritten Liste aus 103 bleiben für Anhalten und `confirmLost` keine Stellen außer dem Dienst.
  - Prüfung: critical · Regeltest aus 103; Test je Methode und Art · manual
- [ ] Läuft die Session schon irgendwo, startet das Fortsetzen keinen zweiten Prozess. Eine Session mit `unclear` setzt niemand ohne den Nutzer fort (E105).
  - Prüfung: critical · Test je Art; Fälle in `fixtures/session-access/cases.json` · manual
- [ ] Klären prüft zuerst Prozessnummer und Startzeit (106, 107): Ist der alte Prozess beendet, ruht der Chat. Läuft er, kann der Nutzer ihn beenden. Lässt es sich nicht belegen, genügt sein Ja (E395). Kein anderer Aufrufer kann das Ja geben.
  - Prüfung: critical · Test je Fall und Art; Test mit neu vergebener Prozessnummer; Test je Art von Aufrufer · manual
- [ ] Anhalten geschieht zuerst sanft. Endet der Prozess nach einigen Sekunden nicht, steht am Chat „reagiert nicht“ (en „not responding“). Hart beendet ihn Minimap nur auf Klick des Nutzers, nie von selbst (E399).
  - Prüfung: critical · Test mit einem Prozess, der nicht endet: kein hartes Ende ohne Klick, danach kein Prozess übrig; Test je System · manual
- [ ] Bis das Ende belegt ist, bleibt der Schreiber gesperrt, auch bei „reagiert nicht“ und nach gescheitertem hartem Beenden.
  - Prüfung: critical · Test: Fortsetzen in diesem Zustand wird abgewiesen · manual
- [ ] Fortsetzen und Anhalten zur selben Zeit enden eindeutig: Entweder läuft genau ein Prozess oder keiner.
  - Prüfung: critical · Test mit beiden Reihenfolgen, nativ und Terminal · manual
- [ ] Die Rückfragen beim Beenden, die Zeitgrenze des Autopiloten und das Löschen einer Sandbox verhalten sich wie vorher.
  - Prüfung: standard · Tests unter `tests/unit/main/quit/`, des Autopiloten und der Sandbox laufen · manual

## Comments

- 2026-12-28: Geteilt nach dem Gegenlesen des Architekten: Umbenennen, Archivieren, Wiederherstellen und Löschen stehen in 126.
- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Über #35, #46 und #48 in #30. `session-control.test.ts` (25) und `turn-process.platform.test.ts` (1) bestanden unter Linux. Die Tests prüfen unter anderem die Fensterrückfrage und die Wiedervergabe einer Prozessnummer. Bei unklaren nativen Chats belegt das Ende des Kerns allein kein Ende des Agenten. Offen bleiben der sanfte und der ausdrücklich bestätigte harte Stopp mit echten Prozessen auf macOS und Windows sowie die Rückfragen beim Beenden. Der Nachweis der grünen PR-CI für diesen Stand steht aus.
