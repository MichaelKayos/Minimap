---
stage: verify
---

# 26: Das Backlog auf dem Handy ist leer, obwohl Pull Requests offen sind

**What to build:** Das Backlog zeigt die offenen Pull Requests auch dann, wenn das Laufwerk des Projekts nach einem Neustart des Rechners eine andere Nummer hat, und nur die, die auf GitHub noch offen sind.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 7, 8

**Anforderungen:** A4

## Befund

- Gefunden vom Nutzer am 25.12.2026 in PR #372: Backlog leer bei 25 offenen Pull Requests.
- Die Kennung eines Projekts enthält die Gerätenummer des Laufwerks (`directoryId`: Gerät, Dateinummer, Anlegezeit). Bei einem System auf USB wechselt sie je nach Reihenfolge beim Start, hier von 2050 (`sda2`) auf 2066 (`sdb2`). `decideBinding` hielt den Projektordner darum für einen neu angelegten (`path-reused`); ohne Projekt liest die App weder Datensätze noch GitHub.
- Die Handyseite zeigte neben dem Grund „Keine Pull Requests in den offenen Projekten“.
- Dahinter lag ein zweiter Fehler: Datensätze längst gemergter Pull Requests nennen sich noch offen; der leichte Abgleich fragt nur offene ab und widersprach ihnen nicht (71 statt 25 Zeilen).

## Abnahmekriterien

- [x] Ändert sich nur die Gerätenummer, bleiben Projekt und Arbeitskopien dieselben; ein neu angelegter oder umgezogener Ordner bleibt unklar.
  - Prüfung: critical · Unit-Test der Regel und des Bestands · studio
- [x] Nach einem Abgleich fehlt in der Liste, was GitHub nicht mehr als offen nennt; ein danach angelegter Pull Request bleibt stehen.
  - Prüfung: standard · Unit-Test · studio
- [x] „Keine Pull Requests“ steht nur da, wenn jedes gezeigte Projekt schon abgeglichen wurde.
  - Prüfung: standard · Komponententest · studio

## Comments

- Belegt an `4ac24e609`: `binding.test.ts`, `work-context-relink.test.ts`, `pull-request-view.test.ts`, `Pulls.test.ts`; CI-Lauf 51750131827 grün („Entwurf grün“). Lesend gegen die echten Daten: genau die 25 offenen Pull Requests.
- Entstand unter der neuen Nummer schon ein zweites Projekt für weitere Worktrees, bleiben beide bestehen; zusammengeführt wird nichts von selbst.
- Dieselbe Schwäche hat die Bindung der Inbox (`dev:ino` in `inbox-host.ts`): siehe [agent-inbox/49](../../agent-inbox/issues/49-bindung-nach-neuem-git-ordner-gesperrt.md).
