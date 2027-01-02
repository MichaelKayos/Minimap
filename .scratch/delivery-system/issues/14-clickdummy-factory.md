# 14: Clickdummy: Factory am Backlog

**What to build:** Ein klickbarer Entwurf zeigt Knopf, Einrichtung, ersten Auftrag, Factory-Ansicht, Pause und Ändern auf dem Handy.

**Type:** prototype

**Status:** ready-for-agent — beginnt, wenn #372 gemergt und die obere Zeile umgebaut ist

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F1 bis F5

**Anforderungen:** A1, A2, A5, A8, A9, A10, A11

**Wie:** Skill `ui-clickdummy`, aus den echten Bausteinen der Handyseite. Die obere Zeile des Backlogs wird mit remote-control/336, 341 und 342 umgebaut; der Entwurf nutzt deren gemeinsame Stelle für Werkzeuge der Seite.

**Zustände:** nicht eingerichtet, Einrichtung läuft, Einrichtung angehalten, wartet auf Rollen mit Startprompt, arbeitet, wird pausiert, pausiert, braucht dich, Rechner nicht erreichbar, Gerät ohne Recht.

## Abnahmekriterien

- [ ] Der ganze Weg vom ersten Tipp bis zur Factory-Ansicht lässt sich durchklicken, auch mit Abbruch und Fortsetzen.
  - Prüfung: review · Nutzer klickt ihn durch · manual
- [ ] Beim Einrichten ist zu sehen, was entsteht, wer wo läuft und was das Team selbst darf, bevor etwas angelegt wird.
  - Prüfung: review · Nutzer · manual
- [ ] Bei 320 und 390 Pixel ist nichts abgeschnitten, Ziele messen mindestens 44 Pixel, jeder Zustand steht als Wort da.
  - Prüfung: standard · Bilder beider Breiten · manual
- [ ] Die Session `remote-control` hat ihn gegengelesen, der Nutzer hat ihn abgenommen.
  - Prüfung: critical · Kommentar mit Datum · manual

## Comments
