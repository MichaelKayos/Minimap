---
stage: verify
---
# 51: `EnvironmentView.vue` entlasten

**What to build:** EnvironmentView.vue entlasten.

**Type:** task

**Blocked by:** [app-rahmen/49](49-befehle-und-tasten-aus-dem-register.md), [user-interface/10](../../user-interface/issues/10-navigation-an-einer-stelle.md), [architecture/100](../../architecture/issues/100-besitz-in-der-oberflaeche-ueber-vue-scope.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 4.5, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.5; Review 6. **Was:** „Gehe zu“-Befehle, Schublade und Fokus im Raster in Composables. Die Aufrufe von `follow()` (heute 11) laufen über die Liste aus 4.8. Die zehn weitergereichten Ereignisse der Seitenleiste gehen über Store oder Befehle (4.1).

## Abnahmekriterien

- [x] Unter 500 Zeilen (heute 990); höchstens acht Stores (heute 17).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, Nachzählung vor dem Umbau auf `39d99301`: `EnvironmentView.vue` hat 958 Zeilen (`wc -l`) und für ESLint `max-lines` 765 Codezeilen (Script 482, Template 116, Style 167; CSS- und HTML-Kommentare zählen mit). Die Datei ruft 19 Stores auf. Zehn Ereignisse reicht die Seitenleiste weiter. `follow()` wird nicht mehr direkt aufgerufen; die Liste `useFollowers` hat 13 Einträge (12 Stores und `windowCommands`). Allein mit den Composables des Pakets wären es geschätzt rund 600 Zeilen und rund 490 Codezeilen, und die 8 Stores wären nicht erreichbar gewesen, weil schon die Liste der Folgenden 12 Stores hält. Deshalb angehalten und gefragt.
- Entscheidung Koordinator 2026-12-10:
  1. Die Liste der Folgenden kommt nach `composables/use-environment-followers.ts`. EnvironmentView ruft sie auf, der Scope bleibt dort. Die Messlatte zählt nur die Stores, die EnvironmentView selbst nutzt.
  2. Es gibt eine eigene Komponente `components/sessions/SessionOverview.vue` mit Raster, Kacheln, Filter, Fokus im Raster und dem zugehörigen CSS. `restoreFocus()` geht über `defineExpose`.
  3. Seitenleiste und Bäume rufen die Stores direkt. Für „Alle Sessions“ und „Features“ gilt `navigate` bzw. die Befehle, wo es passt. Der Drawer-Store bekommt `close({ focusWorkspace: true })` und genau eine Marke, die das Composable der Schublade einlöst. Der Eintrag in `ownWindowKeys` wechselt auf das Composable.
- 2026-12-10, umgesetzt (Branch `pol/app-rahmen-51`).
  - **Änderung:**
    - Neu sind `components/sessions/SessionOverview.vue` (Zähler, Filter, Raster, Kacheln, Fokus im Raster, Reihenfolge der Terminals, eigenes CSS) und vier Composables:
      - `use-sidebar-drawer.ts`: Schublade und Spalte, Esc, Strg+F, Einlösen der Marke.
      - `use-go-commands.ts`: „Gehe zu“, `planGo` ausführen.
      - `use-sidebar-actions.ts`: die zehn Aktionen von Seitenleiste und Bäumen, dazu `useOpenSession` für Baum und „Gehe zu“.
      - `use-environment-followers.ts`: die Liste der Folgenden mit den Befehlen und Meldungen des Fensters.
    - `stores/drawer.ts` hat `close({ focusWorkspace })` und die Marke `focusWorkspace`.
    - `SidePanel.vue` führt aus, was Baum und Explorer melden. Ihr Prop `narrow` entfällt, sie liest den Drawer-Store.
    - `SidebarViews.vue` ruft die Aktionen selbst auf und berechnet `place` selbst.
    - `ownWindowKeys` nennt `use-sidebar-drawer.ts` statt `EnvironmentView.vue`.
    - Die Regel für `.top` steht jetzt in `OverviewTop.vue`, weil fallow sie in der neuen Komponente als toten Selektor gemeldet hat.
    - Dokumentation: `docs/architecture.md` (Zeile zu `stores/`), `docs/howto/menuebefehl-mit-kuerzel.md` und `docs/howto/ansicht-im-hauptbereich.md`.
  - **Zahlen vorher → nachher:**
    - Zeilen 958 → 400.
    - `max-lines`-Codezeilen 765 → 329.
    - Stores 19 → 8: dialogs, drag, explorer, new-session, sessions, terminals, view, workflow-navigation.
    - Weitergereichte Ereignisse der Seitenleiste 10 → 0.
    - `max-lines`-Warnungen im Repo 33 → 32. `EnvironmentView.vue` warnt nicht mehr. `EnvironmentView.test.ts` lag schon vorher über 450 und sinkt von 468 auf 465. Die neuen Fälle stehen in `EnvironmentView.drawer.test.ts`.
  - **Kriterium „Unter 500 Zeilen; höchstens acht Stores“:** erfüllt, 400 Zeilen und 8 Stores (Zählung mit `wc -l` und `grep -o "use…Store()"`). Nicht abgehakt, das macht der Review.
  - **Abweichungen:**
    - „Alle Sessions“ im breiten Fenster: Der Fokus bleibt auf dem Eintrag in der Seitenleiste. Vorher ging er ins Raster zurück. Im schmalen Fenster kommt er wie bisher über die Marke ins Raster.
    - Öffnet man eine Session aus der Schublade, deren Terminal erst noch anhängt, steht der Fokus kurz im Raster statt auf dem Knopf der Seitenleiste, bis sich das Terminal die Tastatur nimmt.
    - Befehle passten für „Alle Sessions“ und „Features“ nicht: In der Oberfläche führt nur der Hauptprozess Befehle aus, und „Alle Sessions“ geht einen anderen Weg (park und grid) als `go-backToGrid`. Beide laufen über `navigate` bzw. den Store.
  - **Geprüft:**
    - `npm run typecheck`, `npm run lint` (0 Fehler).
    - Unit-Tests unter `tests/unit/renderer` (Projekte node, dom, ssr: 284 Dateien, 2956 Fälle).
    - Lint-Tests `fenster-tasten`, `grenzen`, `komponenten-ohne-schreiben` und `tasten-aus-dem-register`.
    - `npm run build`, `npm run budget`, `npm run quality:change -- --base feature/fundament` (keine Befunde).
    - E2E `05-raster-und-terminal` (15 bestanden) und `14-datei-neben-vollbild` (41 bestanden) einzeln nach `npm run build:e2e`.
  - **Nicht geprüft:** `npm run check`, die übrige E2E-Suite (etwa `22-session-baum` und `15-tastatur`, die Seitenleiste und Schublade berühren), Coverage.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte. 400 Zeilen (329 Codezeilen), 8 Stores, 0 weitergereichte Ereignisse.
