# 66: Importe des Rahmens ohne passende Art von Beitrag

**What to build:** Ordner für neue Arbeit und Breiten der Leisten kommen aus den Ansichten; danach steht keiner der unten genannten Importe mehr auf der Erlaubnisliste.

**Type:** task

**Blocked by:** 13, 23, 31, 33, 35, 36, 39, 43, 58, erweiterungen/86

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · ohne Stufe · Entscheidungen 36, 60, 83, 90

**Anforderungen:** A1, A2, A21

**Weg** (Entwurf aus Ticket 13, Entscheidungen 83 und 90). Dieses Ticket baut die ersten zwei Zeilen und prüft die übrigen:

| Import | Weg | Gebaut in |
| --- | --- | --- |
| `stores/view.ts` → `frame/worktree-here.ts` | `folder` in `describe` der Ansicht; die Datei zieht zu den Worktrees | hier |
| `stores/sidebar.ts` → `frame/studio-layout.ts` | `sidebars` in den Daten der Seite; die Datei zieht zum Design-Studio | hier |
| `OperationStack.vue` → `sessions/status` | Der Hinweis trägt sein Wort selbst | 43 |
| `App.vue` → `WhiteboardHost.vue` | `windowParts` (Entscheidung 83) | 58 |
| `EnvironmentRightSidebar.vue` → `workflow/ReviewChat.vue` | Ansicht in `right`, vorübergehend gezeigt | 36 |
| `frame/view-transitions.ts` → `explorer/edit-guard` | `leave` im Vertrag | 23 |
| `frame/workspace-view.ts` → `sessions/start-steps` | zieht zu den Sessions | 35 |
| `frame/plugin-slots.ts` → `frame/studio-sidebar-follow.ts` | fällt mit `studioFrame` | erweiterungen/86 |

Nach der Nachzählung: `OperationStack.vue` → `sessions/status` (die Freigabe-Anfragen löst Ticket 72); `App.vue` → `WhiteboardHost`; `EnvironmentRightSidebar.vue` → `workflow/ReviewChat.vue`; `frame/view-transitions.ts` → `explorer/edit-guard`; `frame/workspace-view.ts` → `sessions/start-steps`; `stores/view.ts` → `frame/worktree-here.ts` (Worktrees); `frame/plugin-slots.ts` → `frame/studio-sidebar-follow.ts` (Design-Studio); `stores/sidebar.ts` → `frame/studio-layout.ts` (Design-Studio, nachgetragen aus Ticket 20).

## Abnahmekriterien

- [x] Je Import steht die Art des Beitrags oder der Umzug fest, nummeriert im Plan.
  - Prüfung: review · Verweis auf Ticket 13 · manual
  - Beleg: manuell · Entscheidungen 83 und 90 im Plan · 2291d7882
- [ ] Keiner der genannten Importe steht mehr auf der Erlaubnisliste.
  - Prüfung: standard · Erlaubnisliste ohne diese Zeilen · test
- [ ] Whiteboard, Prüf-Chat und die Rückfrage beim Wechsel verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests grün; E2E `--affected` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgetragen: `stores/sidebar.ts` → `frame/studio-layout.ts` hatte kein Ticket, Ticket 63 verlangt aber eine leere Liste. Mit dem Import zieht auch die Fachdatei `studio-layout.ts` zum Design-Studio.
- 2026-12-25, Weg je Import als Vorschlag nachgetragen, `needs-info` bleibt bis zur Antwort von Luis; blockiert von den Tickets, die sechs der acht Importe lösen (Ticket 13).
- 2026-12-25, Person: Wege angenommen (Entscheidung 90), `needs-info` aufgehoben.
