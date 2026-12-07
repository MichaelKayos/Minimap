# 37: Herkunft auch in Kopfzeile, Session-Auswahl und Umschalter

**Früher:** `herkunft/02`

**What to build:** Überall, wo die Oberfläche heute den Ort einer Session nennt, also in der Kopfzeile der Session, in der Session-Auswahl und im Session-Umschalter, steht dieselbe Herkunft wie in der Kachel im Raster: App, VS Code oder CLI, bei Hintergrund-Sessions mit dem Zusatz „Hintergrund“. Danach nennt die Oberfläche den Ort nur noch als diesen Zusatz. Intern bleibt der Ort, denn Anhängen, Umbenennen und Übernehmen hängen davon ab.

**Blocked by:** 36 (Herkunft im Raster anzeigen)

**Status:** resolved

- [x] Die Kopfzeile der Session zeigt die Herkunft samt Tooltip statt des Orts
- [x] Die Session-Auswahl zeigt die Herkunft statt des Orts
- [x] Der Session-Umschalter zeigt die Herkunft statt des Orts (neben dem Modell)
- [x] Alle Stellen nehmen dieselbe Formulierung wie die Kachel, also kein zweiter Weg, sie zu bilden
- [x] Werden die Wörter für den Ort („App“, „Terminal“) in der Oberfläche nicht mehr gebraucht, sind sie aus den Texten entfernt. Was die Fehlermeldungen beim Umbenennen nutzen, bleibt
- [x] Tests für die drei Stellen, DE und EN

## Comments

- Umgesetzt zusammen mit Ticket 01: Alle vier Stellen (Kachel, Kopfzeile, Auswahl, Umschalter) nehmen `originWord` (Tooltip: `originTitle`) aus `src/renderer/src/status.ts`. `locationWord` und `locationLabels` sind entfernt, „Terminal“ und „App“ als Ortswörter stehen nicht mehr in der Oberfläche; die Fehlermeldungen (`renameBlock`, `hostAppPhrases`) sind unberührt.
- Die Kopfzeile zeigt ohne bekannte Herkunft wieder „–“ wie früher beim Ort (geändert 2026-12-04, Wunsch des Nutzers).
- Tests: Die Formulierung ist in `status.test.ts` getestet; die drei Komponenten selbst sind nicht gerendert getestet (kein DOM-Testwerkzeug im Repo), und DE/EN entfällt, weil die App nur Deutsch kennt. Darum ist dieses Kriterium offen.
- E2E ergänzt (2026-12-04, `describe('Herkunft')`): Kopfzeile (Wort und Tooltip), Session-Auswahl und Umschalter (neben dem Modell) sind gerendert geprüft. Damit fehlt an diesem Kriterium nur noch DE und EN.
- Offen gehalten (2026-12-04): Der Teil „DE und EN“ wartet auf die Übersetzung, die gerade über einen anderen Pull-Request kommt.
- Übersetzt (2026-12-05, Merge von `main` in `codex/windows-diagnostics`): Deutsch ist gerendert per E2E geprüft, Englisch nur über die gemeinsame Formulierung (`originWord`/`originTitle`) im Unit-Test `status.test.ts`; die drei Komponenten sind auf Englisch nicht gerendert geprüft.
