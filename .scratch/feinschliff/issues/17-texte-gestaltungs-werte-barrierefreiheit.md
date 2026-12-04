# 17: Texte, Gestaltungs-Werte, Barrierefreiheit

**What to build:** Englisch liest sich wie von jemandem geschrieben, der Englisch spricht, jede Fläche nutzt dieselben Farben und Größen, und ein Bildschirmleser erfährt, was passiert. Befunde U22, U23, U25, T17, A8.

1. **Englische Texte** (U23): alle Dateien unter `src/shared/i18n/en/` einmal durchlesen und glätten. Mindestens: „Start“ als Seitenname wird „Home“, „Beside“ wird „Open beside“, „Claude Code asks for itself“, „Possible once the app is attached.“, der Satz zu Emojis im Namen. Zu technisch: „"claude agents --json" did not return a list.“, „The CLI worker thread ended (code n).“ Ein Begriff für Ordner und Umgebung, wie in Ticket 11 gewählt.
2. **Feste Texte im Code** (A8): der deutsche Satz in `resume.ts:152` und `Unerwartete ID` in `adapters/claude-cli/index.ts:34` in den Katalog. Blankes `Error` über IPC wird `Failed` mit Art: `stop.ts:129, 137`, `terminals.ts:275`, `ipc/routes/terminal.ts:87`, `ipc/routes/window.ts:11`. Der Wächter `tests/lint/feste-texte.test.ts` erkennt auch deutsche Sätze ohne Umlaut (Liste häufiger Wörter) und `new Error(` mit Satz an Stellen, die über IPC gehen.
3. **Gestaltungs-Werte** (U22): `MarkdownView.vue` nutzt `--mono`, `--inset`, `--line`, `--accent` statt `Menlo` und fester Farben. Jede Ladeanzeige ist `LoadingNotice`. Schriftgrößen und Radien auf eine kleine Skala bringen und als Variablen in `App.vue` führen.
4. **Lesbarkeit** (U25): keine Angabe unter 12 px. Block `@media (forced-colors: active)`: Statuspunkte bekommen einen Rand, damit sie im Kontrastmodus von Windows sichtbar bleiben. Was heute nur im `title` steht und zum Bedienen nötig ist, ist auch per Tastatur erreichbar (`aria-describedby`).
5. **Vorlesen** (T17): Ein fester Live-Bereich je Fenster sagt Schritte, Abschluss („Session bereit“) und Fehler je einmal an. Der Zustand eines Schritts steht als versteckter Text da, nicht nur als Zeichen aus CSS.

**Blocked by:** 04, 16

**Status:** ready-for-agent

- [ ] Englische Texte durchgesehen, Liste der geänderten Schlüssel unter „Comments“
- [ ] Wächter schlägt bei einem deutschen Satz ohne Umlaut an (Test mit Beispiel). Kein fester Text mehr in `src/main` außerhalb des Katalogs und des Protokolls
- [ ] Unit-Tests: Die fünf Stellen werfen `Failed` mit Art, die Oberfläche zeigt den Text aus dem Katalog
- [ ] Suche im Quelltext der Oberfläche: keine feste Farbe und keine feste Schrift außerhalb von `App.vue` und `terminal-look.ts`
- [ ] Kleinste Schriftgröße der Oberfläche 12 px
- [ ] Kontrastmodus von Windows eingeschaltet: Statuspunkte sichtbar, Screenshot unter `assets/`
- [ ] E2E: Der Live-Bereich enthält nach einem Start „bereit“, nach einem Fehler die Meldung genau einmal

## Comments

