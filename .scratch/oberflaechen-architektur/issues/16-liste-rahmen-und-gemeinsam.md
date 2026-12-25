---
stage: verify
---

# 16: Die Liste für Rahmen und gemeinsam

**What to build:** Eine gepflegte Liste ordnet Stores, Composables und die Dateien in `components/dialogs/` den Klassen Rahmen und gemeinsam zu; was nicht gelistet ist, gilt als Bereich.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 0 · Entscheidungen 6, 9, 20, 27, 39, 57

**Anforderungen:** A13

Grundlage: [Zuordnung](../research/zuordnung-stores-composables.md) mit Nachtrag zu Entscheidung 57; die Nachzählung nennt 7 Stores und 13 Composables, die dort noch fehlen.

## Abnahmekriterien

- [x] Eine Datei im Repo (Ort nach `docs/architecture.md`, „welches Werkzeug prüft welche Regel“) listet jede Datei aus `stores/`, `composables/` und `components/dialogs/`, die Rahmen oder gemeinsam ist, mit ihrer Klasse; die zwölf Fälle aus Entscheidung 57 und die 10 app-weiten Dialoge stehen darin wie entschieden.
  - Prüfung: standard · Liste gegen Entscheidungen 27 und 57 abgeglichen · manual
  - Beleg: test · rahmen-liste.test.ts, 53 Tests im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Ein Test scheitert, wenn eine gelistete Datei fehlt, wenn eine als „gemeinsam“ gelistete Datei einen Bereich importiert, oder wenn der Rahmen einen Store oder ein Composable importiert, das weder gelistet noch auf der Erlaubnisliste steht.
  - Prüfung: standard · Unit-Test unter `tests/lint/` oder `tests/unit/scripts/`, rot bei jedem der drei Fälle · test
  - Beleg: test · rahmen-liste.test.ts, 53 Tests im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Die 7 Stores und 13 Composables ohne Klasse aus der Nachzählung haben eine; wo das Kriterium aus Entscheidung 39 nicht entscheidet, steht der Fall als Frage im Kommentar und nicht geraten in der Liste.
  - Prüfung: review · Kommentar nennt jede der 20 Dateien mit Klasse oder Frage · manual
  - Beleg: commit · scripts/quality/app-frame/classes.json; offene Fälle entschieden mit 78 und 79 · f7e1724df
- [x] `docs/architecture.md` nennt die Liste, ihr Kriterium und das Werkzeug, das sie prüft.
  - Prüfung: standard · Abschnitt gegen A13 abgeglichen · manual
  - Beleg: commit · docs/architecture.md · f7e1724df

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, gebaut und neu gezählt auf dem Stand mit `main` (`9b82e546e`).
  - **Ort:** Liste `scripts/quality/app-frame/classes.json` (`frame`: 27 Stores, 50 Composables, 10 Dialoge; `common`: 1 Store, 11 Composables). Ausgangslisten je Zielbereich `scripts/quality/app-frame/imports/<bereich>.txt`, Zeile `<von> → <nach>`. Leser und Rechnung `tests/lint/rahmen-liste.ts`, Test `tests/lint/rahmen-liste.test.ts`.
  - **Ausgangswert:** 73 Importe in 39 Dateien des Rahmens in Stores und Composables ohne Eintrag, davon 18 in `ohne-bereich.txt`. Zum Rahmen zählen hier die Dateien der „Einteilung“, nicht die Stores und Composables der Klasse Rahmen; deren eigene Importe in Bereiche (etwa `right-sidebar`, `use-environment-followers`) stehen auf keiner Liste.
  - **Die 7 Stores der Nachzählung:** `editing` Bereich (Vorschau), `extension-development` Bereich (die Kern-Erweiterung), `workflow-board` Bereich (Board). `git-branch` Frage 3, `sandbox` und `setup` Frage 1, `extension-trust` Frage 2.
  - **Die 13 Composables der Nachzählung:** `use-popup-menu` gemeinsam (vier Bereiche, importiert keinen). `use-start-actions`, `use-start-cards`, `use-start-environments`, `use-start-focus`, `use-start-overviews`, `use-folder-actions`, `use-setup-plan`, `use-setup-run`, `use-app-search`, `use-file-feed` Frage 1. `use-combobox` und `use-investigation` Frage 4.
  - **Neu seit der Erhebung, vom Rahmen importiert:** `view-tabs` und `view-panes` Rahmen (Teile von `view`), `use-start-i18n` gemeinsam (`use-i18n` baut darauf auf, beide sind die Sprache).
  - **Vom Rahmen nicht importiert, aber nach dem Wortlaut des Kriteriums gelistet:** Rahmen: `layout-memory`, `leave-guards`, `page-filters`, `view-frame`, `view-open`, `use-closing-pane-kinds`, `use-environment-scope`, `use-file-jumps`, `use-new-terminal-key`, `use-overlay-escape`, `use-overlay-pane`, `use-page-filter`, `use-project-start`, `use-session-search-key`, `use-sidebar-drag-source`, `use-slot-drag`, `use-tab-keys`, `use-view-history`, `use-workspace-restore`, `use-workspace-switcher`. Gemeinsam: `capabilities`, `use-busy`, `use-full-confirmation`, `use-menu-focus`, `use-now`, `use-save-soon`.
  - **Frage 1:** Welche Klasse hat, was nur Startseite, Einrichtung und Suche nutzen (die Ordner sind Rahmen, Entscheidung 9), aber keinen Zustand der Hülle hält? Betroffen sind die 12 oben, dazu ohne Import aus dem Rahmen `recent-items`, `app-commands`, `use-orphans`, `use-sandbox-changes`, `use-sandbox-removal`, `use-search-sources`, `use-environment-search-sources`, `use-file-source`, `use-recent-search`, `use-recent-opens`, `use-text-search`, `use-text-links`. Vorschlag: Rahmen, wie ihr Ordner und wie `use-sandbox-moving` (Entscheidung 57).
  - **Frage 2:** Gehört die Verwaltung der Erweiterungen im Fenster zum Rahmen wie `plugin-register` und `user-extensions` (Entscheidung 57)? `extension-trust`, dazu `plugin-failures`, `user-extension-parts`, `user-extension-status`, `use-plugin-states`, `use-plugin-scopes`, `use-pane-kind-view`, `use-extension-list`. Vorschlag: Rahmen.
  - **Frage 3:** `git-branch` ist nach dem Wortlaut gemeinsam (Git-Leiste und Sessions nutzen es, es importiert keinen Bereich), dem Inhalt nach Git; bei `git-bar` entschied 57 nach dem Inhalt. Was gilt? Ebenso `prompt-texts`, `use-pr-messages`, `use-cli-call-messages`, `use-agent-defaults`, `use-offered-models`, `use-row-centers`. Vorschlag: der Inhalt, also Bereich.
  - **Frage 4:** `use-combobox` nutzen nur die Ordnersuche und ein Bereich (Sessions): gemeinsam wie `use-row-menu`? `use-investigation` hält einen Sprung auf eine Seite (Navigation), importiert aber Arbeitsstände und Pull Requests: Rahmen oder Bereich? Vorschlag: gemeinsam; Bereich (Arbeitsstände).
  - Weiter ungelistet und damit Bereich, obwohl der Name an den Rahmen denken lässt: `reading-positions`, `session-window-focus`, `page-context`, `use-page-exists`, `use-page-key`, `use-quick-start-here`, `use-follow-language`.
- 2026-12-25, die vier Fragen entschieden (Entscheidung 78 im Plan): Luis hat geantwortet „ja, übernimm die vier Vorschläge so“.
  - **Frage 1, Rahmen:** 1 Store (`setup`) und 19 Composables eingetragen; ihre Importeure sind nur `components/start`, `components/setup`, `components/search` und einander.
  - **Nicht eingetragen, weil der Code dem Satz „nutzen nur Startseite, Einrichtung und Suche“ widerspricht** (Importeure außerhalb davon): `sandbox` (`SandboxMovingDialog.vue`), `recent-items` (`use-inbox-frame`, `use-open-file`, `use-recent-opens`, `use-show-alone`, `use-sidebar-actions`), `app-commands` (`use-go-commands`), `use-recent-opens` (nur `use-environment-followers`). **Vorschlag:** `sandbox` und `app-commands` Rahmen, denn jeder Importeur ist Rahmen; `recent-items` und `use-recent-opens` Rahmen, denn sie halten den Verlauf der geöffneten Dinge, auch wenn zwei Composables eines Bereichs hineinschreiben. Bis dahin gelten sie als Bereich und stehen in `ohne-bereich.txt`.
  - **Frage 2, Rahmen:** 3 weitere Stores neben `extension-trust` und 4 Composables eingetragen, zusammen 8.
  - **Frage 3, Bereich:** die sieben Dateien bleiben ungelistet. `FolderSwitcher.vue` → `git-branch` steht jetzt in `git-bar.txt`.
  - **Frage 4:** `use-combobox` gemeinsam. `use-investigation` Bereich; `AppSearch.vue` → `use-investigation` steht in `work-contexts.txt`.
- 2026-12-25, Befunde aus dem Review behoben. Die Zahlen hier ersetzen die der ersten Zählung oben.
  - **Liste heute:** Rahmen 33 Stores, 74 Composables, 10 Dialoge; gemeinsam 1 Store, 13 Composables.
  - **Module aus `src/shared` (P1-1):** `neutralShared` in `classes.json` nennt die 33 neutralen Module und Ordner der Nachzählung („Unter `src/shared`“) statt des Vergleichs mit Ordnernamen. Was fehlt, gilt als Fachmodul und macht eine gemeinsame Datei rot; Proben mit `session.ts`, `new-session.ts`, `git/worktrees.ts`, `accounts/instance.ts`, `contract/workflow-runs.ts` (rot) und `settings.ts`, `plugins/define.ts`, `contract/index.ts` (grün). Keine gemeinsame Datei importiert heute ein Fachmodul.
  - **Ohne Einordnung in `src/shared`:** Die Nachzählung nennt „kein Bereich“ für `sandbox/`, `agent-provider.ts`, `provider-settings.ts`, `claude-check.ts` und „unklar“ für `cli-calls/`; Module, die der Rahmen nicht importierte (etwa `path-containment.ts`, `registration.ts`, `external-url.ts`), nennt sie gar nicht. Alle gelten bis zu einer Entscheidung als Fachmodul. **Vorschlag:** `sandbox/` und `claude-check.ts` Rahmen, `agent-provider.ts` neutral, `provider-settings.ts` Einstellungen, `cli-calls/` Sessions.
  - **Rahmen als Quelle (P1-2):** Auch die Stores und Composables der Klasse Rahmen zählen als Quelle; `stores/view.ts` → `stores/inbox.ts` ist rot (Probe). **Ausgangswert der Stufe 0: 162 Importe in 61 Dateien** (59 Importe in 35 Dateien der Ordner und Dialoge, unverändert gegenüber dem Stand nach Entscheidung 78; 103 Importe in 26 Stores und Composables, neu gezählt), 11 davon in `ohne-bereich.txt`. Das ist der erste gemessene Bestand, keine Verlängerung.
  - **Welcher Zielbereich** in den neuen Zeilen steht, folgt dem Inhalt des Ziels, etwa `use-open-file` und `editing` Vorschau, `personal-target` Arbeitsstände, `worktree-group` Worktrees, `entry-menu` und `deleting` Explorer.
  - **Vollständigkeit (P1-3):** Zwei oder mehr Bereiche nutzen, auch über andere Composables, und keinen importieren 14 ungelistete Dateien. Gemeinsam: `use-external-open` (Vorschau, Canvas), `use-canvas-flow` (Canvas, Workflows, Studio; Messung für Vue Flow ohne Fachinhalt). Dem Inhalt nach Bereich: `use-studio-tabs` (Design-Studio; anders als im Befund, der Kopfkommentar nennt nur das Studio als Leser), `idea-draft` (Studio), `guest-clip` (Browser, einziger direkter Importeur ist `use-guest-bounds`), `git-bar` und `git-branch` (Git), `guide` und `review-writes` (Board), `inbox-chat-open` (Agenten-Postfach), `worktree-group` (Worktrees), dazu `use-pr-messages`, `use-cli-call-messages`, `use-row-centers` nach Entscheidung 78. `use-worktree-diff` und `git-checkout` sind Bereich (Git), sie importieren `shared/git`.
  - **Aus „gemeinsam“ gestrichen (P2-4):** `use-save-soon` (Einstellungen: Der Kopf nennt die Seite „Einstellungen“, seine fünf Importeure speichern Abschnitte davon, auch `use-template-autosave`: seinen Reiter zeigt `SettingsTemplates.vue`) und `use-full-confirmation` (Sessions: die Rückfrage zum Profil „Ohne Rückfragen“; die Anzeige `FullConfirmation.vue` liegt in `components/sessions`).
  - **Die sieben Namen, die an den Rahmen denken lassen (P2-6):** `reading-positions` Rahmen (hält die Lesestelle des Verlaufs; `view-history` nimmt und setzt sie, ihr Typ liegt in `frame/view-history.ts`, importiert keinen Bereich). `use-page-exists` Rahmen (beantwortet für Zurück und Vor, ob es eine Seite noch gibt; seine vier Importe in Bereiche stehen auf den Ausgangslisten). `use-follow-language` gemeinsam wie `use-start-i18n` (dieselbe Sprache; einziger Importeur ist der Einstieg `main.ts`). `session-window-focus` Sessions (nur `terminals` nutzt es: eine Session in einem anderen Fenster zeigen). `page-context` Sessions (was eine Session über die gezeigte Seite erfährt; importiert `sessions/page-context`). `use-page-key` Whiteboard (Schlüssel aus `whiteboard/page`, nur vom Whiteboard genutzt). `use-quick-start-here` Sessions („Neue Session“; importiert `new-session` und `native-quick-start`).
  - **`stores/dialogs` (P2-7):** A13 nennt ihn als Beispiel für gemeinsam, die Liste führt ihn als Rahmen: Er hält Zustand der Hülle und importiert `sessions/dialog-preset`, könnte also nicht gemeinsam sein; Nachtrag bei A13.
  - Belegt mit `npx vitest run tests/lint/rahmen-liste.test.ts` (26 Tests grün), ESLint, oxlint und oxfmt auf die geänderten Dateien.
- 2026-12-25, die letzten vier Dateien entschieden (Entscheidung 79): `sandbox`, `app-commands`, `recent-items` und `use-recent-opens` sind Rahmen und eingetragen. 11 Zeilen in `ohne-bereich.txt` fallen damit weg. Neu gezählt werden die vier Importe der Dateien selbst: `use-recent-opens` → `session-panes`, `workflow-navigation`, `workflow-state` (Ticket 61) und `recent-items` → `shared/recent-items`.
- 2026-12-25, Vermerk aus dem Review: Beim Zusammenführen mit Ticket 03 (`bcc4d99bb`) kam `stores/right-sidebar.ts` → `stores/session-panes.ts` auf `sessions.txt`. Der Import ist keine neue Abhängigkeit: Der Teil der Felder lag vorher in `terminals`, den dieselbe Datei schon importierte. Die Nacharbeit zu 03 darf die Zeile wieder streichen.
- 2026-12-25, Befund aus dem Review: `use-follow-language` ist aus „gemeinsam“ gestrichen. Einziger Importeur ist der Einstieg `main.ts`, das Kriterium aus Entscheidung 39 (mindestens zwei Bereiche) erfüllt es nicht.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei.
- 2026-12-25, `main` mit #79 gemergt: `use-plugin-lists` steht als Rahmen in `classes.json`. Der Code stand bis dahin in `SidePanel.vue`, nur sie nutzt ihn; er hält die Listen der Seitenleiste, also Zustand einer Region (Entscheidung 39), und importiert keinen Bereich.
