---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 29: Umschalter des Ordners in der Titelzeile

**What to build:** In der Titelzeile einer Umgebung steht, bündig mit dem Arbeitsbereich, ein Umschalter mit Logo, Ordnername und Git-Branch; er öffnet die zuletzt geöffneten Ordner, „Ordner öffnen …“ und „Startseite“.

**Type:** task

**Blocked by:** 28

**Status:** resolved

## Was gebaut wird

- Der Knopf zeigt Logo (`BrandLogo`), Ordnername (vorn, kürzt zuletzt) und Git-Branch (kürzt zuerst, im schmalen Fenster weg). Der Tooltip zeigt den Pfad.
- Das Menü (im Stil der App, wie im Klick-Dummy; es ist ein Teil der Oberfläche, kein App-Menü):
  - Überschrift „Zuletzt geöffnet“, die Einträge aus `environments.recent` mit Name und Pfad, Häkchen am aktuellen Ordner.
  - „Ordner öffnen …“ mit Kürzel, „Startseite“.
- Ein anderer Ordner öffnet sich in seinem eigenen Fenster oder holt es nach vorn. **Das fragende Fenster bleibt offen.** Heute schließt `openEnvironment(path, origin)` das fragende Fenster (gedacht für die Startseite); für den Umschalter braucht es einen Weg, der das Umgebungs-Fenster nicht schließt und damit auch nicht `askBeforeClosing` auslöst.
- Den Branch beobachtet ein gemeinsamer Beobachter für Umschalter und Statusleiste, nicht zwei.
- Tastatur: Enter/Leertaste öffnen, Pfeiltasten, Home/End, Enter wählt, Esc schließt und gibt den Fokus an den Knopf zurück. `aria-haspopup`, `aria-expanded`, Rollen `menu`/`menuitemradio`/`menuitem`.

## Nicht in diesem Ticket

- „N braucht dich“ an anderen Ordnern, wie im Dummy. Dafür bräuchte die Oberfläche die wartenden Sessions anderer Fenster (neues Ereignis im Vertrag). Eigenes Ticket, wenn gewünscht.

## Abnahmekriterien

- [x] Der Umschalter zeigt Logo, Ordnername und Branch; bei langen Namen kürzt erst der Branch, dann der Name; im schmalen Fenster ohne Branch.
- [x] Das Menü listet die zuletzt geöffneten Ordner mit Häkchen am aktuellen, dazu „Ordner öffnen …“ und „Startseite“.
- [x] Ein anderer Ordner öffnet sich im eigenen Fenster oder kommt nach vorn; das aktuelle Fenster bleibt offen und fragt nichts (Unit-Test im Hauptprozess, E2E).
- [x] Bedienbar nur mit der Tastatur; Esc gibt den Fokus an den Knopf zurück (Komponententest).
- [x] Ein Beobachter für den Branch, Statusleiste und Umschalter zeigen denselben Wert.
- [x] Texte in `de` und `en`; `npm run check` grün.

## Comments

### 2026-12-08, Umsetzung (Agent, Branch `worktree-agent-a0483f1d597b6a5df`, aufbauend auf `feature/28-eigener-fensterrahmen`)

`npm run check` grün bis auf `npm ls --depth=0`: Im Worktree zeigt `node_modules` per Junction auf das Hauptverzeichnis, `npm ls` meldet deshalb „extraneous“. Typecheck, Lint, 369 Testdateien (3700 Tests) und `quality` laufen; fallow nur berichtend (`OrderedPair.vue`, `vue-eslint-parser`, Komplexität: nicht aus diesem Ticket).

**Umgesetzt:** `FolderSwitcher.vue` (in `TitleBar.vue` an der Stelle von Logo und Name), gemeinsamer Branch-Beobachter `stores/git-branch.ts` (Statusleiste und Umschalter teilen eine Anmeldung bei `api.git`), neue Anfragen `environments.openBeside` und `environments.chooseBeside` (`openEnvironment(path, origin, { keepOrigin })` schließt das fragende Fenster nicht und löst damit auch kein `askBeforeClosing` aus).

**Offen (deshalb bleibt `stage` unverändert):**
- Kriterium 1 (Kürzen von Branch und Name, Branch weg im schmalen Fenster): nur per CSS umgesetzt (Branch hat `flex-shrink` 100, unter 760 px `display: none`), nicht im laufenden Fenster gemessen. Der Komponententest prüft Logo, Name, Branch und Tooltip.
- Kriterium 3: Unit-Test im Hauptprozess ist da (`open-environment.test.ts`: Fenster bleibt offen, nichts wird gefragt, auch bei schon offenem Ziel, fehlendem Ordner und „Ordner öffnen …“). Ein E2E fehlt: Es bräuchte ein zweites Umgebungsfenster im E2E-Aufbau, das war nicht billig.

**Entscheidungen und Abweichungen:**
- „Ordner öffnen …“ im Umschalter lässt das aktuelle Fenster ebenfalls offen (`chooseBeside`); die Knöpfe „Ordner wechseln“ der Seitenleiste und das Menü der App ersetzen das Fenster weiter wie bisher (kommt mit 31).
- Fehlt der Ordner eines Eintrags, zeigt der Umschalter den Hinweis im aktuellen Fenster (die Startseite ist ja nicht zu sehen).
- Die Liste wird beim Öffnen des Menüs geholt (`environments.recent`), nicht abonniert. Steht der aktuelle Ordner nicht darin, erscheint er trotzdem oben mit Häkchen.
- Das Menü ist ein eigenes `role="menu"` im Stil der Board-Menüs (`usePopupMenu`, `menu-keys`); Typeahead (Anfangsbuchstabe) kommt von dort. Als Pfeil am Knopf dient das Symbol `right`, gedreht.
- „Startseite“ nutzt `app.showStartPage` (öffnet oder holt die Startseite nach vorn); das Fenster der Umgebung bleibt offen.
- `Zurück`/`Vor` (30) sind nicht berührt; Tests der Titelzeile (`TitleBar.test.ts`, `App.test.ts`) auf die neue Klasse angepasst.

2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht. Geschlossen.
