---
stage: verify
---
# 07: Suchfelder der Seitenleiste entfernen

**What to build:** Die Suchfelder in den Reitern „Work“ und „Worktrees“ entfallen; Mod+F und `/` im Session-Baum öffnen die Suche mit „Sessions“, und aus einem Reiter geöffnet ist dessen Filter vorgewählt.

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

Plan: [App-Suche](../specs/app-suche.md), Q2, Q13, Q14, Q27. Ersetzt das Suchfeld aus [sessions/42](../../sessions/issues/42-session-baum-in-der-seitenleiste.md); [testing/30](../../testing/issues/30-e2e-session-suche-esc-reihenfolgeabhaengig.md) geht hierin auf.

## Abnahmekriterien

- [x] `SessionTreeSearch` und das Feld in `WorktreeList.vue` entfernt, samt Suchlogik in `sessions/session-tree.ts`, die sonst niemand nutzt; `SidebarSearch.vue` entfällt, wenn ungenutzt.
- [x] Mod+F (`sessions-search`) öffnet die Suche mit „Sessions“; auf Board, Feature Backlog und Inbox fokussiert Mod+F weiter den Filter der Seite.
- [x] `/` im Session-Baum öffnet die Suche mit „Sessions“; die Buchstabensuche im Baum bleibt.
- [x] Aus einem Reiter der Seitenleiste geöffnet ist dessen Filter vorgewählt (Work → Sessions, Files → Dateien).
- [x] Filter auf Board, Feature Backlog und Inbox unverändert, bis auf die einheitliche Taste Strg+F im leeren Feld (Entscheidung 2026-12-13).
- [x] `GLOSSARY.md`, `docs/user-flows.md` und Kürzel-Hilfen nachgeführt; E2E `22-session-baum` angepasst, auch der Fall aus testing/30.

## Comments
- 2026-12-12: AFK-fertig geprüft (ready-for-orchestrator). Auf Wunsch noch nicht übergeben: wartet auf die Abnahme des Klickdummys aus 01; danach Kriterien gegen den Dummy abgleichen und auf `ready-for-agent` setzen.
- 2026-12-12: Klickdummy abgenommen; im Lauf implement-feature auf `feature/suche` gebaut.
- 2026-12-12: Gebaut in Welle 3 und in `feature/suche` gemergt; Prüfung am Ende des Laufs. Zur Abnahme: Platz von „Alle zuklappen“ (eigene Zeile rechts oben im Reiter Work); `sessions-search` bleibt als Mod+F → Suche mit „Sessions“ (Q13).
- 2026-12-12: Prüfung am Ende des Laufs: `npm run check` mit Typprüfung, Lint, Format, Build, Budget und Qualität grün; Unit-Tests 8363 bestanden, 3 nur unter Last rot (ProjectSetup, claude-provider/turns), allein grün; `npm run quality:change` gegen 61a12688 ohne Befund; E2E fake 214 bestanden, 3 unter Last rot und allein grün, dazu 22b „Strg+F öffnet die Suche …“ nachgeführt und grün (Strg+F aus der Seitenleiste öffnet die Suche mit „Sessions“, wie im abgenommenen Klickdummy). In die Prüfspalte mit einem offenen Kriterium. Offen (5): Board, Feature Backlog und Inbox zeigen im leeren Filterfeld jetzt das Kürzel Strg+F (`kbd`); das Ticket verlangt unveränderte Filter, Entscheidung des Nutzers. Abweichung zu (2), wie im Klickdummy: Mit dem Fokus in der Seitenleiste oder ohne sichtbaren Filter öffnet Strg+F auch dort die Suche mit „Sessions“. Zur Abnahme: Platz von „Alle zuklappen“ (eigene Zeile rechts oben im Reiter Work), Entscheidung des Nutzers.
- 2026-12-13: Entscheidung: Strg+F fokussiert auf den Inbox-Reitern „Aufträge“, „Agenten“ und „Einstellungen“ das eigene Suchfeld; umgesetzt. Der Reiter „Einstellungen“ hat kein Suchfeld; dort öffnet Strg+F weiter die Suche mit „Sessions“.
- 2026-12-13: Entscheidungen: (Q1) „Alle zuklappen“ steht im Reiter „Work“ nicht mehr in einer eigenen Zeile, sondern am rechten Ende der Ansichten „Alle Sessions · Features“; umgesetzt am Ende der Zeile „Inbox“, der einzigen dieser Zeilen ohne Plus, direkt über dem Baum (rechts bündig mit dem Knopf im Reiter „Dateien“). Die Alternative, der Knopf neben dem Plus von „Alle Sessions“, wäre ein zweites Symbol in derselben Zeile. Aussehen, Beschriftung und Wirkung unverändert; der Platz `tools` in `SessionTree.vue` entfällt; Reiter „Dateien“ unverändert. (Q2) Die einheitliche Taste Strg+F (`kbd`) im leeren Filterfeld von Board, Feature Backlog und Inbox bleibt; Kriterium 5 damit erfüllt.
