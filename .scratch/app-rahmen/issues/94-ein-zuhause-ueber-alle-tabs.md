---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 94: Ein Zuhause je Session und Datei über alle Tabs

**What to build:** Eine Session, Shell oder Datei steht in höchstens einem Feld über alle Tabs. Gezeichnet wird der vordere Tab, dazu bleibt der zuletzt gezeigte Workspace-Tab hinter einer Seite montiert; Terminals in Tabs dahinter hängen ohne neues `attach` an Kachel oder Seitenleiste. Entwürfe in Dateien und Canvas überstehen den Wechsel ohne Rückfrage.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 3, 15, 17, 20, 21, 22, 23, 26, Abschnitt „Zeichnen“, Risiko „Neuaufbau beim Wechsel“. Heute sucht `paneOfTerminal` (`stores/view.ts:272`) nur in der gezeigten Anordnung; `targetOf` in `EnvironmentTerminals.vue`; `adoptIds` in `layout.ts`; Fenster übergreifend `terminals.showElsewhere`.

## Abnahmekriterien

- [x] Öffnen einer Session oder Datei, die in einem anderen Tab steht, bringt diesen Tab nach vorn und aktiviert ihr Feld; Ziehen in eine Randzone ist für sie aus, wie heute für Inhalte der Anordnung
  - Prüfung: standard · Unit-Test, E2E · manual
- [x] Ein Wechsel des Tabs startet kein `attach` und keine Shell; die Zahl der Prozesse bleibt gleich
  - Prüfung: critical · E2E zählt Prozesse und `attach`-Aufrufe über mehrere Wechsel · manual
- [x] Workspace → Tab mit Seite → zurück baut die Felder nicht neu auf (der Workspace blieb montiert, wie app-rahmen/43)
  - Prüfung: standard · Komponententest zählt Montagen · manual
- [ ] Ein ungespeicherter Entwurf in Datei oder Canvas übersteht den Wechsel zwischen zwei Workspace-Tabs ohne Rückfrage und ist danach unverändert da (je Pfad gehalten); Vorschau- und Canvas-Slot folgen dem neuen Feld; erst Schließen des Tabs fragt, einmal für alle seine ungespeicherten Dateien (Entscheidung 21)
  - Prüfung: critical · Store-Test der Wächter und E2E mit geänderter Markdown-Datei · manual
- [x] Ein Wechsel zwischen zwei Workspace-Tabs mit je vier Terminal-Feldern zeichnet das erste Bild in unter 100 ms; der Messwert steht im Kommentar. Wird das verfehlt, bleiben die zwei zuletzt benutzten Workspace-Tabs montiert (Entscheidung 26)
  - Prüfung: critical · Messung mit `npm run live` in der echten App, Wert im Kommentar · manual
- [x] Neue Session, neues Terminal, Cmd+P, „Daneben öffnen“ und Session aus einem Ticket landen nach Entscheidung 22: Workspace-Tab vorn → neues Feld dort; Seite oder loser Tab vorn → loser Tab; „Daneben öffnen“ im losen Tab macht ihn zum Workspace-Tab
  - Prüfung: standard · Store-Test je Weg · manual
- [x] Ein Link in einem festen Tab mit Seite öffnet sein Ziel im losen Tab (Entscheidung 23)
  - Prüfung: standard · Store-Test · manual
- [ ] Mit zwei Fenstern desselben Ordners geht eine Session, die im anderen Fenster offen ist, dorthin (`showElsewhere`)
  - Prüfung: standard · E2E · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Prüfung von Hand nach dem Bau (Nutzer): vier Terminal-Felder in zwei Tabs wechseln, Eindruck des Tempos; geänderte Markdown-Datei und Canvas über einen Wechsel.
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 in zwei Teilen (Merge f4c0b755a), Prüfung am Ende. A (e266a3ee1, dcd7ea687, 0588b7773, beba60f98): ein Zuhause über alle Tabs (Suche fensterweit, `withoutHomesElsewhere`), Randzonen aus für Inhalte anderer Tabs, Entscheidungen 22 und 23, `terminals.isHere`. B (42661b093, 054644c91, a3afe8891, ca217ff42, cd449db30, 1513e9da1): ein Wechsel des Tabs fragt nie, Entwürfe je Pfad geparkt und beim Einhängen zurück; Schließen fragt einmal für alle Dateien; Cmd+P ersetzt den losen Tab, nur ein Pfad aus dem Terminal kommt daneben. Messung (Entscheidung 26, `npm run live`, zwei Workspace-Tabs mit je vier Shells, 20 Wechsel): Median 72,5 ms bis zum ersten gezeichneten Bild, höchstens 78 ms; kein Rückfall nötig. E2E neu: `06-nebeneinander-arbeiten/zwischen-tabs-wechseln` (ein Attach über vier Wechsel; Entwurf ohne Rückfrage, Schließen fragt einmal). Offen: E2E für zwei Fenster nicht möglich (die App holt das vorhandene Fenster eines Ordners nach vorn), nur Unit-Tests;  Canvas verliert beim Wechsel Änderungen still, wenn das Schreiben scheitert (wie bisher beim Schließen).
- 2026-12-22: Entscheidung des Nutzers: Ein gespeicherter Workspace, als Tab geöffnet, öffnet wie gespeichert; sein Inhalt zieht aus dem anderen Tab um, dessen Felder leer stehen bleiben (Plan, Entscheidung 3). Gebaut in 2fe2f68ec, 93085723f, 0d1dfd521, 4de5a4f2c: `withHomesMovedTo`, ein geänderter Entwurf zieht ohne Rückfrage mit, das Terminal ohne neues `attach`; `ansichten-speichern` lokal 3/3.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Offen: Canvas hält seinen Entwurf nicht je Pfad; scheitert das Schreiben beim Wechsel, ist die Änderung ohne Rückfrage weg (Entscheidung 21 nur für Dateien erfüllt). Nur Unit-Tests (`terminals.isHere`, `showElsewhere`); ein E2E mit zwei Fenstern geht im Rahmen nicht, von Hand prüfen.
- 2026-12-23: Das offene Kriterium geht als Folgeticket 103, 115 weiter.
