---
stage: verify
---

# 12: Pause und Fortschritt im Kanal

**What to build:** Ein Team lässt sich über den Kanal pausieren und fortsetzen, und ein Befehl zeigt seinen Fortschritt aus Dateien, für alle Anbieter gleich.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F3

**Anforderungen:** A8, A9, A12, A13

**Wo:** `.claude/skills/session-channel/` (`channel.mjs`, Regeln), Vorlagen in `product-team`.

**Pause:** Ein Zustand im Kanal mit Zeitpunkt, Rolle und Grund. Setzen und aufheben dürfen Leitung und Inbox, die Inbox auf Wort des Nutzers. Wer pausiert liest, beginnt nichts Neues, sichert Laufendes und meldet „ruht“. Setzen und Aufheben wecken jede wartende Rolle.

**Fortschritt:** Aus Kanal, Tickets und Akten, nicht aus Erzählungen: offene Aufträge je Rolle, Lieferungen, was auf den Nutzer wartet, letzter Stand mit Alter.

**Grenzen:** Eine Pause bricht nichts ab. Sie lässt sich bei Cloud-Sessions nicht erzwingen; der Fortschritt sagt darum, wer schon ruht und wer noch arbeitet.

## Abnahmekriterien

- [x] Nach dem Setzen zeigt `lesen` die Pause zuerst, und wartende Rollen wachen auf.
  - Prüfung: critical · Test mit zwei wartenden Rollen · manual
  - Beleg: test · `tests/unit/scripts/session-channel-pause.platform.test.ts`, zwei wartende Rollen, Anhalten und Fortsetzen · 4f4b4575f5
- [x] Während der Pause lehnt der Befehl neue Aufträge ab; Fragen, Antworten und Lieferungen gehen weiter.
  - Prüfung: critical · Test je Art · manual
  - Beleg: test · `tests/unit/scripts/session-channel-pause.platform.test.ts`, Auftrag abgelehnt, die übrigen vier Arten gehen · 4f4b4575f5
- [x] Andere Rollen als Leitung und Inbox können sie weder setzen noch aufheben.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-pause.platform.test.ts`, eine bauende Rolle kann beides nicht, auch nicht über eine Nachricht · 4f4b4575f5
- [x] Der Fortschritt nennt je Rolle „arbeitet“, „ruht“ oder „kein Zeichen seit …“, als Text und mit `--json`.
  - Prüfung: standard · Test der Ausgabe · manual
  - Beleg: test · `tests/unit/scripts/session-channel-pause.platform.test.ts`, alle drei Zustände in `--json`, dazu der Text · 4f4b4575f5
- [x] Ein Kanal ohne diesen Zustand läuft unverändert weiter.
  - Prüfung: critical · Test mit einem Kanal der Version 1.1 · manual
  - Beleg: test · `tests/unit/scripts/session-channel-pause.platform.test.ts`, Kanal ohne Eintrag; dazu von Hand: Eine Session mit dem Befehl aus 1.1 (3e7a08ed25) wacht bei der Pause auf · 4f4b4575f5

## Comments

- 2026-12-28: Gebaut vom Product Owner des Delivery Systems, der Nutzer hat es erlaubt. Unabhängige Prüfung steht aus.
- Abweichung: Der Fortschritt liest nur den Kanal. Tickets und Pull Requests zeigt schon das Projekt-Kit; beides zusammen bringt die Factory-Ansicht (16).
- Wer für den Nutzer spricht, steht als `anlaufstelle` in der Teamdatei. Daran hängen das Recht zum Anhalten und „wartet auf den Nutzer“.
- „Kein Zeichen“ gilt nach drei Stunden ohne Stand und Nachricht, wenn noch etwas offen oder nicht geliefert ist, sonst „schweigt, nichts offen“. Das ist eine Beobachtung: Ein langer Lauf schweigt auch.
- Ein beschädigter Eintrag zählt als Pause, weil Anhalten die sichere Seite ist. Die Leitung hebt ihn mit `fortsetzen` auf.
- Mit dabei sind drei P3 aus der Prüfung von C: Hinweis auf unsichtbare Zeichen, Texte für ein Team ohne Agile Coach (zwei Stellen).
- Nicht geprüft: Windows, macOS, echte Sessions.
- 2026-12-28, unabhängige Prüfung über den Delivery Manager: frei für `delivery-system/v1`, vor dem Umstieg ein P2 und fünf P3. Behoben: „ruht“ gehört jetzt zu genau einer Pause (`ruht/<rolle>`), ein Stand von Hand zählt nur mit „ruht:“ oder „ruht“ allein; `anlaufstelle` muss true sein; Steuerzeichen vom Branch werden nicht gezeigt, Zeiten aus der Zukunft zählen nicht; Umstieg und Vorlage berichtigt.
- Bekannt: Wer pushen darf, kann die Dateien des Kanals auch ohne den Befehl ändern. Das galt schon vorher und steht jetzt in SKILL.md.
- Unter Windows ist `fortschritt` vermutlich langsam, weil jede Nachricht ein eigener Git-Aufruf ist: Ticket 20.
- 2026-12-28, Nachprüfung: noch ein P2, behoben. Ein Auftrag zählt, bis eine Lieferung darauf kommt; eine Antwort wie „übernommen“ genügt nicht. Wer Aufträge nur mit einer Antwort beendet, steht darum nach drei Stunden auf „kein Zeichen“, mit dem Auftrag daneben. Dazu ein P3: Eine alte Ruhemarke entscheidet nicht mehr allein.
