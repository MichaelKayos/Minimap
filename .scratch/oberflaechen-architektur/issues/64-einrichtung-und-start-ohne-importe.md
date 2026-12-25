# 64: Einrichtung und Start ohne Importe aus Bereichen

**What to build:** Einrichtung und Startseite gehören zum Rahmen und importieren keinen Bereich mehr: Was sie brauchen, ist Baustein, Rahmen oder neutral.

**Type:** task

**Blocked by:** 13, 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · ohne Stufe · Entscheidungen 9, 60, 84, 85

**Anforderungen:** A1, A21

**Weg** (Entscheidungen 84 und 85, je Import in [Importe ohne klare Stufe](../research/importe-ohne-stufe.md)):

- `WorkflowDialog.vue` (mit `workflow/dialog-shortcut`) und `StartSessionToggle.vue` ziehen nach `ui/`, `ProviderSegment.vue` nach `setup/`.
- `providerAvailability`, `isProviderBlocked` und `resolveInitialProvider` (`sessions/new-session-form`) sowie `providerShortName` und `ProviderBadge.vue` werden gemeinsam.
- Die Session nach der Einrichtung startet ein Befehl der Erweiterung `board` statt des Stores `workflow-board`.
- `statusClass`, `sessionStatusWord` und `statusHint` ziehen in den Rahmen; die Typen `SessionStatus`, `SessionOverview` und `SessionOverviews` in ein neutrales Modul unter `src/shared`.
- `shared/sandbox/`, `agent-provider`, `claude-check`, `recent-items`, `ribbon-menu-commands`, `git/git-requirement` und `git/git-version` kommen in `neutralShared` von `classes.json`.

Nach der Nachzählung: `setup` → `sessions/ProviderSegment.vue`, `workflow/StartSessionToggle.vue`, `workflow/WorkflowDialog.vue`, `sessions/new-session-form`, Store `workflow-board`; `start` → `sessions/status` (2), dazu 10 Importe aus `shared/sandbox` und `shared/session`.

## Abnahmekriterien

- [x] Der Weg je Import steht fest (Beitrag, gemeinsames Modul oder Umzug) und ist als Entscheidung im Plan nummeriert.
  - Prüfung: review · Verweis auf Ticket 13 · manual
  - Beleg: manuell · Entscheidungen 84 und 85 im Plan · ba5baa30f
- [ ] Kein Modul, das dieses Ticket in `neutralShared` einträgt, holt Werte aus einem Bereich (reine Typimporte ausgenommen); `agent-provider` verliert dafür `cli-calls/types` und `provider-quota`, `text-shape` (genutzt von `sandbox/marker`) wird mit eingetragen.
  - Prüfung: standard · Importe der eingetragenen Module gegen `classes.json` · manual
- [ ] `components/setup` und `components/start` importieren keinen Bereich.
  - Prüfung: standard · Erlaubnisliste ohne diese Zeilen · test
- [ ] Einrichtung und Startseite verhalten sich wie vorher, auch ohne geöffnete Umgebung.
  - Prüfung: standard · Bestehende Tests grün; E2E `--affected` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Weg nach den Entscheidungen 84 und 85 nachgetragen, `needs-info` aufgehoben (Ticket 13).
