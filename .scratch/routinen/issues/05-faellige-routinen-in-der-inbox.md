# 05: Fällige eigene Routinen in der Inbox

**What to build:** Die Inbox zeigt die eigenen fälligen und überfälligen Routinen leise in einer Gruppe „Routinen“, ein Eintrag je Routine, ohne Benachrichtigung, Ton oder Zähler am Ribbon.

Plan: [Routinen](../spec.md), D6, V7, V8.

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Eine Routine erscheint in der Inbox genau dann, wenn sie *fällig* oder *überfällig* ist und als eigene zählt (D6). Ein Klick öffnet ihre Seite im Bereich „Routinen“.
  - Prüfung: standard · Komponententest mit einer fälligen, einer überfälligen, einer erledigten und einer pausierten Routine · manual
- [ ] Ohne Zuordnung „das bin ich“ zählt jede Routine als eigene, auch eine mit `agent:` (V7). Die Zuordnung der Kontakte (Branch `docs/kontakte`, Kontakte V5) ist hinter einer Funktion gekapselt, die Kontakte später ersetzt; mit ihr zählen `human:<eigene-id>` und der Agent des eigenen Kontakts.
  - Prüfung: review · Unit-Test der Funktion ohne Zuordnung; Review prüft, dass nur diese Stelle „ich“ bestimmt · manual
- [ ] Fremde Routinen stehen nie in der Inbox, nur in der Liste der Routinen (D6).
  - Prüfung: standard · Unit-Test mit Zuordnung auf einen anderen Kontakt · manual
- [ ] Keine Desktop-Benachrichtigung, kein Ton, kein Eintrag in `inboxAlerts`; der Zähler am Ribbon und in der Titelzeile ändert sich nicht (V8).
  - Prüfung: standard · Test auf die Zählregel in `src/renderer/src/frame/ribbon-counts.ts` · manual
- [ ] Die Routinen-Erweiterung liefert die Einträge; die Inbox kennt keine Routinen-Dateien. Die Stelle, an der die Inbox Einträge anderer Kern-Erweiterungen aufnimmt, ist beschrieben und hat einen Test. Fehlt sie noch, baut dieses Ticket sie (die Abschnitte der Seitenleiste stehen in `src/renderer/src/frame/sidebar-lists.ts`; `agent-inbox/37` liefert sie nicht).
  - Prüfung: review · Review prüft, dass die Inbox nichts aus `src/main/routines/` importiert · manual
- [ ] Ort und Ruhe der Einträge entsprechen dem abgenommenen Clickdummy.
  - Prüfung: critical · Nutzer prüft in der laufenden App · manual

## Comments

- 2026-12-20 · Übergabe an den Autopilot.
