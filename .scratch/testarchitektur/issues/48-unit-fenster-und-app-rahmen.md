# 48: Fenster und App-Rahmen im Hauptprozess mit Vitest prüfen

**Früher:** `testing/95`, davor `codebase-quality/52`

**What to build:** Öffnen und Wechseln von Umgebungen, Fensterzustand, Fenstertitel, Rückfrage beim Schließen, Diagnose, Sprachwechsel und Menü haben Unit-Tests mit gefaktem Electron; die E2E-Fälle dazu sind entfernt oder im Ordner-Smoke aufgegangen.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Ein Fake für `BrowserWindow` und `WebContents` steht bereit (`tests/unit/fake-window.ts` aus Ticket testing/83, oder hier angelegt und dort übernommen).
- [x] `src/main/open-environment.test.ts` (neu, `vi.mock('electron')`): Abbruch und Fehler lassen die Startseite offen (6957), Wechsel ohne Rückfrage schließt das alte Fenster (6974), Entfernen und Wiederherstellen (6985), gelöschter Ordner ohne Dialog (7006), Abbruch, Fehler und gleicher Ordner (7053), schnelle Doppelklicks öffnen ein Fenster (7097).
- [x] `src/main/windows.test.ts` (neu): Die offene Umgebung kommt nach vorn (7077).
- [x] `window-all-closed` und `activate` aus `src/main/app/compose.ts` herausgelöst und getestet (7124, heute nur unter macOS).
- [x] `src/main/leave.test.ts` (neu): Nur das gefragte `webContents` antwortet, zerstörte oder abgestürzte Fenster gelten als frei (4552).
- [x] `src/main/window-state-store.test.ts` (neu): Größe und Lage je Umgebung (3842).
- [x] `src/main/attention-window.test.ts` (neu): Fenstertitel bei 0, 1, 2, 0 wartenden Sessions (3817).
- [x] `src/main/diagnostics.test.ts` (neu): `operations.jsonl` mit Prozesswerten und Spans (3714).
- [x] `src/main/language.test.ts`: Listener bekommen den Wechsel (3925); `menu-template.test.ts` prüft die Reihenfolge der Menüs auch auf Englisch (Stufe `englisch`).
- [ ] E2E: 3817, 3842, 6957, 7053, 7077, 7097, 7124 entfernt; 3714, 4552 gekürzt, 6974 im Ordner-Smoke aufgegangen (Ticket 50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine Komponententests; der Fenster-Fake ist klein und kann hier entstehen. Größter Zeitgewinn eines Bereichs (7077 und 7097 brauchen heute je etwa 20 s). Startseite und Sprache in der Oberfläche: Ticket testing/53. Das Herauslösen aus `compose.ts` ändert App-Code. 7124 läuft heute nie (übersprungen außer unter macOS); als Unit-Test läuft es überall.

### Umsetzung (2026-12-08)

- Herausgelöst: `window-all-closed` und `activate` aus `app/compose.ts` in `app/window-lifecycle.ts` (`quitsWhenAllClosed`, `showsStartOnActivate`, `followWindowLifecycle`); `compose.ts` ruft sie nur noch auf, Verhalten gleich.
- Neue Tests: `open-environment.test.ts` (echtes Dateisystem im Temp-Ordner, `./windows` und `./window-notice` gefakt), `windows.test.ts` (Fake-`BrowserWindow`: Optionen, nach vorn holen, Rückfrage beim Schließen, Startseite, `bringAppToFront`), `window-state-store.test.ts`, `diagnostics.test.ts` (operations.jsonl mit Start, Span, Prozesswerten, Stopp), `app/window-lifecycle.test.ts`. Ergänzt: `language.test.ts` (Zuhörer, Abmelden), `menu-template.test.ts` (Reihenfolge auf Englisch), `attention-window.test.ts` (Titel bei 0, 1, 2, 0). `leave.test.ts` bestand schon und deckt 4552 ab.
- E2E: 3817, 3842, 6957, 7053, 7077, 7097, 7124 sind durch Unit-Tests voll gedeckt (entfernbar); 6974 und 6937-Rest gehen im Ordner-Smoke (Ticket 50) auf; 3714 und 4552 bleiben nur als gekürzter Smoke (Datei `chromium.pftrace` entsteht, Fenster schließen fragt); 3925 bleibt gekürzt (Menüwahl bis neues Fenster englisch, Ticket 53/56). Die zwei Kriterien zu E2E-Entfernung und `npm run check` bleiben offen.
- Nicht abgedeckt: Der Test „Ordner ohne Leserechte“ läuft nicht unter Windows (übersprungen).
- E2E entfernt (Koordinator, 2026-12-08): „zeigt im Titel, wie viele Sessions dich brauchen (Feinschliff 14)“; „merkt sich Größe und Lage des Fensters je Umgebung (Feinschliff 15)“; „lässt die Startseite bei Abbruch und Fehler offen“; „behält das Fenster bei Abbruch, Fehler und demselben Ordner“; „holt eine offene Umgebung nach vorn und schließt das Herkunftsfenster“; „öffnet auch bei schnellen Doppelklicks nur ein Fenster“; „zeigt unter macOS die Startseite nach der letzten Umgebung erst auf Verlangen“. Das Kürzen von 3714, 4552 und 6974 ist Ticket testing/56.

**Koordinator (2026-12-08):** Das E2E-Kriterium ist für die entfernten Fälle abgehakt. Kürzen und Smoke-Fälle führt das Kriterium selbst an Ticket 50 weiter; dort stehen sie unter „Übrig gebliebene E2E-Fälle“.

**Koordinator (2026-12-08):** Nach der Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 sind „lässt die Startseite bei Abbruch und Fehler offen“ und „behält das Fenster bei Abbruch, Fehler und demselben Ordner“ als ein gekürzter Fall zurück („zeigt „Dieser Ordner lässt sich nicht öffnen.“ im Fenster …“): `showNotice` in `window-notice.ts` entscheidet zwischen Hinweis im Fenster und System-Dialog und ist ungetestet (`open-environment.test.ts` mockt es). Das E2E-Kriterium ist darum wieder offen und das Ticket zurück in seiner Spalte; mit einem Unit-Test für `showNotice` kann der gekürzte Fall fallen.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Alle Unit-Kriterien erledigt; das E2E-Kriterium ist durch Journeys und Eigenschaften ersetzt, ein kleiner Unit-Rest (`showNotice`) bleibt. Empfehlung: **schließen**; der Rest ist optional.
  - Erledigt: Die Tests bestehen (u. a. `tests/unit/main/environment/open-environment.test.ts`, `main/quit/stop-from-window.test.ts`, `tests/unit/main/diagnostics/`). 3817, 3842, 6957, 7053, 7077, 7097, 7124 fehlen in der Suite.
  - Gekürzte Fälle als Journeys oder Eigenschaften (Boxen überholt): 6974 und der Hinweis „Dieser Ordner lässt sich nicht öffnen.“ → `tests/e2e/jobs/01-projekt-aufnehmen/ordner-oeffnen.e2e.mjs` (zwei Journeys, „ohne Meldung des Systems“; Schrittlisten gelesen) und `offene-umgebung-nach-vorn.e2e.mjs`; 3714 → `tests/e2e/eigenschaften/protokoll-und-diagnose.e2e.mjs` (Spur von Chromium); 4552 → `tests/e2e/jobs/12-nichts-verlieren/ungespeichertes-beim-schliessen.e2e.mjs`; 3925 → `tests/e2e/sprache/einstellungen.e2e.mjs` und `gemerkt.e2e.mjs`.
  - Rest: `showNotice` in `src/main/page/window-notice.ts` (Hinweis im Fenster oder Dialog des Systems) hat weiter keinen eigenen Test; `open-environment.test.ts` und `stop-from-window.test.ts` mocken die Datei (geprüft per Suche in `tests/`). Die Journey „Ein fehlender Ordner meldet sich im Fenster …“ deckt die Entscheidung über die Grenze. Umgeschrieben: „Unit-Test für `showNotice`: Hinweis im Fenster, solange eines offen ist, sonst Dialog des Systems.“
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen; der optionale Unit-Test für `showNotice` bleibt unbeauftragt.
