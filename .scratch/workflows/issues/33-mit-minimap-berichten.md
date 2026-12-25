# 33: Später: Abschnitt „Wenn Minimap läuft“

**What to build:** Ein freiwilliger Abschnitt im Workflow-Skill meldet Fortschritt und Rückfragen über die Agenten-API, wenn Minimap läuft; ohne Minimap bleibt der Skill unverändert ausführbar.

**Type:** task

**Blocked by:** 32, agenten-zugriff/14, agenten-zugriff/24, agenten-zugriff/26, agent-driven-interactions/82

**Status:** ready-for-agent — gegrillt am 23.12.2026 (S24 bis S33), wartet nur noch auf die Vorlage „Fortschritt eines Laufs“ (agent-driven-interactions/82).

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S6, S12, S18, S24 bis S33 · ADR 0034, ADR 0047

## Abnahmekriterien

- [ ] Der Erzeuger schreibt den abschließenden Abschnitt „Wenn Minimap läuft“ nur mit gesetztem Haken, in beiden Kopien gleich und ohne Wendung eines Anbieters (S27): Er gilt nur, wenn der Agent die Werkzeuge des Servers `minimap` hat (S24); Rückfragen werden je eine Seite aus `decision` oder `grilling` mit wiederholtem Warten ohne Zeitgrenze (S25); eine Fortschrittsseite je Lauf aus „Fortschritt eines Laufs“, je Schritt aktualisiert und am Ende geschlossen (S26). Jeder Schritt verweist mit einer kurzen Wendung darauf; ohne Haken ist der Skill Zeichen für Zeichen wie bisher. Operations- und Werkzeugnamen kommen aus dem Katalog, nie aus dem Textkatalog (S29).
  - Prüfung: standard · Unit-Test des Erzeugers mit und ohne Haken; Test scheitert, wenn eine genannte Operation im Katalog fehlt · manual
- [ ] Der Abschnitt sagt: Scheitert ein Aufruf (ein `reason`, etwa `extension-off`), entfällt der Abschnitt für den Rest des Laufs, der Workflow läuft weiter (S31); wird eine Rückfrage ohne Antwort geschlossen, fragt der Agent im Chat (S25).
  - Prüfung: review · Unit-Test der Texte in Deutsch und Englisch, Wortlaut gegenlesen · manual
- [ ] Der Dialog „Als Skill speichern …“ hat den Haken „Mit Minimap berichten“, nicht vorbelegt, gemerkt je Workflow-ID wie der Name (S5, S28); „Skill aktualisieren …“ behält ihn. Ist er gesetzt und die Erweiterung `interactions` für den Ordner aus, zeigt die Prüfung (30) einen Hinweis, keine Sperre (S32). Eine Änderung des Katalogs zeigt den Skill als *veraltet* über den Vergleich aus 32 (S30).
  - Prüfung: standard · Komponententest des Dialogs; Schritt in der E2E-Journey aus 32 (Haken setzen, speichern, aktualisieren, Haken bleibt) · manual
- [ ] Der Skill läuft in einer Session aus Minimap mit Fortschrittsseite und Rückfrage und in einem fremden Client oder bei geschlossener App ohne den Abschnitt.
  - Prüfung: review · Skill mit und ohne laufende App ausführen, Ergebnis mit Datum im Ticket · manual

## Comments

20.12.2026 · Nicht an den Autopilot übergeben: zurückgestellt (S18), wartet auf die Agenten-API (agenten-zugriff/14).

21.12.2026 · Aus dem Umfang von PR 276 genommen (Entscheidung des Nutzers): eigener PR #297 (`pr-feature-workflows-skill-agenten-a6b0d39`, Stufe ideation), blockiert durch #280 (Agenten-API, agenten-zugriff/14) und #276.

23.12.2026 · agenten-zugriff/14 ist mit #280 gemergt, der Katalog nennt aber nur `view.show`, `view.capture` und `view.windows`. Fortschritt und Rückfragen liegen noch im Server `minimap-interactions`; erst agenten-zugriff/24 (Operationen aus Kern-Erweiterungen) und agenten-zugriff/26 (Interaktionen als Operationen) bringen sie in den Katalog. Entscheidung des Nutzers: PR #297 bleibt bis dahin blockiert, der Abschnitt nennt keine Werkzeuge von `minimap-interactions`.

23.12.2026 · Grilling (Nutzer): Entscheidungen S24 bis S33 im Plan. Das eine Kriterium ist in vier geteilt; die Vorlage „Fortschritt eines Laufs“ ist eigenes Ticket agent-driven-interactions/69, gebaut in PR #297 vor diesem. Kein Clickdummy (S33).

25.12.2026 · agenten-zugriff/24 und agenten-zugriff/26 sind in `main`, Fortschritt und Rückfragen stehen als Operationen `interactions.*` im Katalog. PR #297 ist nicht mehr blockiert. Die Vorlage hat jetzt die Nummer agent-driven-interactions/82 (vorher 69, in `main` anders vergeben).
