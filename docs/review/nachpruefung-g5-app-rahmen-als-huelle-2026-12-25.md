# Zweite Nachprüfung zu G5, „App-Rahmen als reine Hülle“

Stand 25.12.2026 · `review-quality-attributes`, Modus `plan` (G5), nur die Befunde der ersten Nachprüfung · geprüft auf `c4557de83` · Plan: [app-rahmen-als-huelle.md](../../.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md) · davor: [Nachprüfung](nachpruefung-app-rahmen-als-huelle-2026-12-25.md)

Geschrieben von einem frischen, nur lesenden Subagenten und unverändert übernommen, nur die Überschriften stehen eine Ebene tiefer. Was daraus folgt, steht im Plan unter „Gates“ und in Ticket oberflaechen-architektur/15.

## Prüfung G5: App-Rahmen als reine Hülle, Befunde Nr. 1 bis 4 (P1) und 5 bis 12 (P2)

**Empfehlung zu G5: noch nicht freigeben, aber es fehlt nur eine Festlegung.** Kein P0. Ein P1 bleibt: Der neue Vertrag der Rückfrage sagt nicht, was gilt, wenn ein Bereich von selbst sichert und das scheitert. Ein Satz in Plan :382 und eine Ergänzung zu Entscheidung 113 klären es, beides braucht den Nutzer. Danach spricht aus dieser Prüfung nichts gegen G5. Die P2 können in ihre Tickets.

- **Geprüfter Stand:** `git rev-parse HEAD` = `c4557de8352f37404b354fd6a71c543867ff4c59`, Arbeitsbaum sauber.
- `git diff --stat 9778abb16 HEAD -- src tests scripts` ist leer. Die Zeilenangaben der Tickets ab `9778abb16` gelten also.
- Ich habe nur gelesen: keine Tests, kein Build, keine App.

**Pfade:**
- „Plan“ = `C:\Projects\Minimap\.claude\worktrees\pr-357-versuch-terminal\.scratch\oberflaechen-architektur\specs\app-rahmen-als-huelle.md`
- „Wege“ = `…\.scratch\oberflaechen-architektur\research\wege-rahmen-stores.md`
- „T-nn“ = `…\.scratch\oberflaechen-architektur\issues\nn-*.md`
- Code ohne Präfix liegt unter `…\src\renderer\src\`.

### Die vier Befunde (P1)

| Nr. | Stand | Beleg |
| --- | --- | --- |
| 1 Rückfrage | **teilweise** | Zwei Schritte, `LeaveDecision[]` oder `'stay'`, `asking`, `revoke`, `drafts` und `replace.next` stehen im Vertrag (Plan :310–326, :382, :383) und als Kriterien in T-23. Alle vier verlangten Abläufe tragen (siehe unten). Offen ist der Fehlerpfad „erst sichern, bei Scheitern fragen“: neuer Befund N1. |
| 2 Gemerkte Inhalte | **geklärt** | `resolve` (Plan :311, :384) trägt neue ID, Leseansicht, archivierte Session, beendete Shell, gelöschte Datei, leeren dauerhaften Platz und unbekannte Art. Das deckt `frame/layout-memory.ts:175–194`, `frame/sidebar-follow.ts:22–33` und `frame/tab-memory.ts` ab. `identity` ersetzt die Dublettenregel. Zwei Hinweise: N4, N5. |
| 3 Schmale API | **teilweise, Rest P2** | Die Summen stimmen, jeder der 20 Stores hat einen Weg. In der Stichprobe kommen aber 10 von 21 Dateien mit der Form von `FrameApi` (Plan :351–363) nicht aus: N2, N3. |
| 4 Testregel und strenge Prüfung | **geklärt** | Alle nachgeschlagenen Zeilen in T-27, 28, 29, 34, 36, 79 und 80 zeigen, was dort steht. A10, A21, Entscheidung 115, T-28, T-29, T-34 und T-36 passen zueinander. Zwei Hinweise zum Wortlaut: N7, N8. |

#### Zu Nr. 1: die vier Abläufe
- **Wechsel des Workspace mit zwei Entwürfen:** trägt. Er entspricht heute schon `finishPanes` (`frame/view-transitions.ts:51–64`, `:154`).
- **Fensterschluss mit Widerruf:** trägt über `hold.revoke`, `asking` und `drafts`.
- **Entwurf ohne offenen Tab** (Arbeitsstände, Studio, Whiteboard, geparkte Dateien): trägt über `window` mit leerem `contents` und `unsaved(params)`. Das Whiteboard trägt über `WindowContribution`.
- **Seitenwechsel mit Ziel** (Workflows, Studio): trägt über `replace.next`.

#### Zu Nr. 3: Summen und Stichprobe
**Summen nachgezählt:**
- 33 Listendateien mit 499 Importen, davon 217 in die vier Dienste (80, 50, 47, 40) und 282 übrige.
- Jede Zahl je Store und je Bereich stimmt.

**Stichprobe, 21 Dateien** (bei großen Dateien die Stellen mit Rahmen-Zugriff):

| Ergebnis | Dateien |
| --- | --- |
| Weg trägt (7) | `stores/page-context.ts`, `stores/git-bar.ts`, `stores/entry-menu.ts`, `composables/use-guest-freeze.ts`, `use-login-terminal.ts`, `use-settings-navigation.ts`, `use-session-target.ts` |
| Trägt, Bedeutung eines Mitglieds offen (4) | `stores/work-context-review-return.ts`, `stores/worktree-group.ts`, `stores/studio-notes.ts`, `components/workflow/TicketDetails.vue` |
| Trägt in der heutigen Form nicht (10) | `composables/use-open-file.ts`, `use-whiteboard-page.ts`, `use-page-key.ts`, `stores/new-session.ts`, `session-panes.ts`, `shells.ts`, `terminals.ts`, `components/costs/CostPageFrame.vue`, `components/settings/ProviderCliStatus.vue`, `ProviderDiagnostics.vue` |

### P2 Nr. 5 bis 12

- **5:** geklärt, Plan :385.
- **6:** geklärt, Plan :386 und T-25 Kriterium 1.
- **7:** geklärt, Plan :388.
- **8:** geklärt, Plan :396.
- **9:** geklärt, Plan :286 und :385.
- **10:** geklärt, Plan :312, :368 und :395.
- **11:** geklärt, ADR 0060 :5 und Plan :602.
- **12:** geklärt, Plan :433.

### Neue Befunde

| Nr. | Stufe | Stelle | Fehlerszenario | Was ihn klärt |
| --- | --- | --- | --- | --- |
| N1 | **P1** | Plan :382, A16 (:113), Entscheidung 113 (:584), T-23 :25 gegen `composables/use-canvas-leave.ts:46–50`, `stores/editing.ts:170–177` (Aufruf beim Fenster :68–72), `stores/work-context-drafts.ts:243–273`, `composables/use-studio-draft.ts:73`, `use-native-draft.ts:105` | Heute sichern diese fünf Stellen beim Schließen zuerst still und fragen nur, wenn das scheitert. Der Plan verbietet Wirkung in `leave` und sagt „scheitert ein `save`, bleibt alles offen“. Beispiel: Die Canvas-Datei ist gesperrt, der Nutzer schließt das Fenster. Entweder fragt die App jetzt immer, wo sie heute still speichert, oder das Fenster bleibt offen und „Verwerfen“ fehlt. Beides widerspricht A6. | Ein Satz im Plan, vom Nutzer bestätigt, da er Entscheidung 113 ergänzt. Entweder: Ein Bereich, der von selbst sichert, darf das schon in `leave` tun und fragt bei Scheitern. Oder: Scheitert ein `save`, ruft der Rahmen `leave` dieser Ansicht erneut. Dazu ein Testfall in T-23. |
| N2 | P2 | Wege :47 gegen `components/costs/CostPageFrame.vue:51`, `:71` und `costs/back-link.ts:36` | Der Zurück-Link der Kosten nennt die vorige Seite („Sessions“, „Feature Backlog“). Der Weg sagt „kein Zugriff auf den Verlauf“. Baut T-32 (Stufe 2) danach, geht die Beschriftung verloren. Die gefundenen Tests rufen nur die reine Funktion auf (`summary.node.test.ts:104–107`) und melden das nicht. | Vor T-32 entscheiden: ein lesendes Mitglied für den vorigen Eintrag, oder die Beschriftung bewusst aufgeben. |
| N3 | P2 | Plan :351–363, Wege :20, :21, :52 | `FrameApi` fehlen Formen, auf die die Tabelle verweist (Liste unter der Tabelle). | Formen ergänzen, bevor das jeweilige Ticket beginnt. Alle sind Zusätze und brechen nichts. |
| N4 | P2 | Plan :311, :384 | `resolve(params)` kennt weder Region noch Anlass. Die rechte Leiste verwirft heute Sessions, die nicht zu öffnen sind oder in einem anderen Fenster stehen (`right-sidebar-memory.test.ts:53`); im Feld bleiben sie. | Region mitgeben, oder in T-36 sagen, dass `candidates('right')` das entscheidet. |
| N5 | P2 | Plan :384 | `'gone'` schließt ohne Rückfrage. Wird eine Datei mit Entwurf von außen gelöscht, ginge der Entwurf verloren, wenn der Bereich `'gone'` meldet. Heute schließt das Feld nach Löschen in der App (`stores/deleting.ts:162`). | Ein Satz: Hält ein Inhalt Ungespeichertes, ist er nie `'gone'`. |
| N6 | P2 | Plan :314–320 | (a) `close` fasst Schließen und Wechsel des Workspace zusammen. Die Canvas verhält sich dort heute verschieden: still sichern (`use-canvas-leave.ts:46`) oder Speichern/Verwerfen/Abbrechen (`:52`). (b) `finish` bei `window` läuft nach den Antworten dieses Fensters; danach kann ein anderes Fenster das Beenden noch abbrechen (`src/main/windows/leave.ts`). | (a) Mit N1 entscheiden: eigene Art `workspace` oder Angleichung. (b) Ein Satz: Bei `window` verwirft `finish` nichts endgültig, dafür gibt es `drafts`. |
| N7 | P2 | T-29 :21 | „Das abgelöste `sessions` fällt weiter weg“ gilt laut Satz auch für `sidebarTabs`. Dort bleibt es heute gültig und führt zum Workspace (`src/shared/ribbon-areas.ts:82–89`, `settings.test.ts:263`). | „… fällt aus `ribbonOrder` und `ribbonHidden` weg; in `sidebarTabs` liest es sich weiter“. |
| N8 | P2 | T-23, 25, 27, 29, 31, 32, 35, 45 bis 60, 84 | Ihr Kriterium zur Testregel nennt nur `expect(`-Zeilen, nicht die Eingaben. Entscheidung 116 verlangt beides und nennt 27, 29 und 48 ausdrücklich. | Wortlaut aus T-28 übernehmen. |
| N9 | P2 | Plan :383, T-23, T-84 | Der Rahmen hört `app.leaveRequested` statt `editing`. Bestehende Tests nutzen `useEditingStore().follow()` und `addLeaveCheck` direkt (`leave-guards.node.test.ts:90`, `studio-leave.test.ts:28`, `:121`), `use-canvas-sync.node.test.ts:51` prüft `registerLeaveGuard`. T-23 und T-84 nennen dazu keine Ausnahme. | Ausnahmen eintragen, oder beim Bauen bestätigen lassen (Weg aus Entscheidung 116). |

**Zu N3, was fehlt:**
- **`navigate.at`:**
  - ein bestimmtes leeres Feld füllen (`use-open-file.ts:43`, `session-panes.ts:68`, `shells.ts:308`)
  - der äußere Rand `'root'` (`shells.ts:290–293`, `new-session.ts:391`)
  - Öffnen ohne Aktivieren (`use-open-file.ts:73–76`)
- **`close`:** ein leeres Feld nach gescheitertem Start (`new-session.ts:416`). `ViewTarget` braucht eine Ansicht.
- **Workspace:** einen gespeicherten Workspace oder eine ganze Anordnung öffnen (`use-whiteboard-page.ts:82`, `:87`) und die `workspaceId` des vorderen Tabs lesen (`use-page-key.ts`).
- **`start`:**
  - `requireClaude`, das ansagt und die Fehlerbehebung öffnet (`terminals.ts:292`)
  - `problem.fix.command` und Version (`ProviderCliStatus.vue:14`, `:19–28`)
  - der Rohstand (`ProviderDiagnostics.vue:35`)
- **Bedeutung offen:**
  - Klappt `openArea` eine eingeklappte Leiste auf? `setArea` tut es nicht.
  - Gilt `covered` für den Zeitpunkt der Taste, wie `topAt` (`TicketDetails.vue:137`)? Sonst kann ein Esc Menü und Ticket zugleich schließen.
  - Woher kommen die Breiten für `studio-notes.ts:102–114`?

**Zur Stufung:**
- **N1 ist P1**, weil die Klärung eine Nutzerentscheidung und ein kritisches Kriterium berührt und fünf Bereiche trifft. Kein Bau-Ticket kann sie allein festlegen. Die Tests `editing.node.test.ts:168` und `CanvasView.keys.test.ts` („schreibt vor dem Schließen und fragt erst, wenn es dreimal scheitert“) halten das heutige Verhalten fest. Sie rufen die Funktionen direkt auf und würden den Unterschied im Rahmen nicht melden.
- **N2 und N3 sind P2**, obwohl die Stichprobe viele Dateien trifft: Es sind Zusätze, Wege :5 und Plan :387 schreiben für Fehlendes eine Frage an den Nutzer vor, und nur N2 wird schon in Stufe 2 gebraucht. Wer Entscheidung 117 („vor Ticket 25 hat jeder Import einen Weg“) wörtlich nimmt, klärt N3 vor T-25.

### Geprüft ohne Befund

- **Strenge Prüfung:** T-34 „Keine Ausnahme“ stimmt. In den Tests zu `layout-store`, `workspace-library`, `stored-tabs`, `stored-layout` und `right-sidebar-store` steht keine unbekannte Inhaltsart als abgelehnte Eingabe. `kind: 'kaputt'` ist dort eine Tab-Art, `kind: 'file'` in der rechten Leiste eine heutige Art.
- **T-36 und T-62** passen zusammen: `rightBars` und `pageAside` bleiben bis T-62, das dieselben Zeilen als Ausnahme nennt.
- **T-28** Zeilen 36–41 und 157 sowie **T-27** Zeilen 225–230 und 274 stimmen.
- **T-29:** Die Vorlage `fixtures/app-settings/sidebar-tabs-2026-12.json` enthält `board`; die Ausnahme 261–266 ist also richtig.
- **Entscheidung 112** passt zu Plan :390 und T-23. Öffnen holt einen Inhalt heute schon aus der rechten Leiste (`stores/right-sidebar.ts:205–209`).
- **Widersprüche durch die Überarbeitung:** zwischen A17, den Entscheidungen 117 und 118 und T-25, 62, 63 und 84 keine. Neu entstanden ist nur N1, aus Entscheidung 113.

### Nicht geprüft

- Verhalten in der laufenden App, Tests, Typecheck und Leistung. Ob N1 so eintritt, folgt aus dem Wortlaut und dem Code, nicht aus einem Versuch.
- Die übrigen Dateien der 282 Importe. Für sie habe ich nur Mitgliedsnamen per Skript gelesen.
- Heutiges Verhalten der Vorschau bei einer von außen gelöschten Datei mit Entwurf (N5).
- Ob Seitenwächter (Workflows, Studio) heute auch beim bloßen Tabwechsel fragen. A16 sagt „nie“; T-23 sollte es beim Bauen ansehen.
- Ob E2E-Tests die Canvas-Frage beim Wechsel des Workspace oder die Beschriftung des Kosten-Links festhalten. Eine Textsuche fand keine.
- Security, Barrierefreiheit und Performance als eigene Merkmale des Skills. Der Auftrag galt den Befunden.
