---
title: "Fundament"
description: "Was der Review vom 8. Dezember 2026 fand: Fehler beheben, Leitplanken schließen, Nähte vollenden, Zusammenbau und Oberfläche ordnen."
---

# Fundament

Der Plan setzt den [Review](../../../docs/review/foundation-review.md) vom 8. Dezember 2026 (gegen `1c4c81c`) in Tickets um. Der Review prüfte den Umbau aus [Tauri-Bereitschaft](tauri-readiness.md), die Befunde von fallow und den Vergleich mit Obsidian. Ziel ist ein Stand, auf dem sich gut weiterbauen lässt und von dem aus ein späterer Wechsel zu Tauri ein Tausch des Backends bleibt. [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) gilt weiter; kein Ticket enthält Tauri- oder Rust-Code.

Die Tickets liegen im Bereich des Produkts, den sie ändern: die meisten in `technik`, die zu fallow, Lint und Compiler in `codebase-quality`, einzelne in `dateien`, `app-rahmen` und `terminal`. Jedes nennt unter „Bezug“ den Abschnitt des Reviews.

Die Wellen folgen den Abhängigkeiten. Innerhalb einer Welle lassen sich Tickets nebeneinander bauen, soweit „Blockiert von“ nichts anderes sagt und sie nicht dieselben Dateien ändern.

## Welle 0: Reparieren

Fehler und Lücken bei der Datensicherheit, die heute unter Electron bestehen. Kleine, voneinander unabhängige Änderungen. Dazu gehört, dass CI wieder läuft (`testarchitektur/52`, für einen Menschen).

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [reliability/03](../../reliability/issues/03-textschreiber-bedingung-sperre-haltbar.md) | Textschreiber: Bedingung vor jedem Umbenennen, Sperre je Ziel, haltbar | task | – |
| [dateien/25](../../dateien/issues/25-speichern-im-editor-ohne-halbe-datei.md) | Speichern im Editor kann eine leere oder halbe Datei hinterlassen | bug | `reliability/03` |
| [daten-und-persistenz/09](../../daten-und-persistenz/issues/09-kaputte-einstellungsdatei-wird-ohne-spur-ersetzt.md) | Eine kaputte Einstellungsdatei wird ohne Spur ersetzt | bug | – |
| [reliability/05](../../reliability/issues/05-beenden-haengt-wenn-die-oberflaeche-nicht-antwortet.md) | Beenden hängt, wenn die Oberfläche nicht antwortet | bug | – |
| [reliability/06](../../reliability/issues/06-nachrichten-handler-fangen-fehler-ab.md) | Nachrichten-Handler fangen Fehler ab; Kopieren meldet sein Ergebnis | task | – |
| [daten-und-persistenz/10](../../daten-und-persistenz/issues/10-bom-macht-json-dateien-unlesbar.md) | Eine JSON-Datei mit BOM gilt als ungültig | bug | – |
| [infrastructure/13](../../infrastructure/issues/13-dev-web-haengt-auf-claude-wird-geprueft.md) | `dev:web` bleibt bei „Claude Code wird geprüft“ stehen | bug | – |
| [testarchitektur/19](../../testarchitektur/issues/19-waechter-test-scheitert-unter-last.md) | Test „nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat“ scheitert unter Last | bug | – |
| [app-rahmen/33](../../app-rahmen/issues/33-link-zur-installationshilfe-oeffnet-nichts.md) | Der Link zur Installationshilfe öffnet nichts | bug | – |
| [app-rahmen/34](../../app-rahmen/issues/34-esc-in-rueckfrage-verlaesst-die-leseansicht.md) | Esc in einer Rückfrage verlässt vermutlich auch die Leseansicht | bug | – |
| [terminal/23](../../terminal/issues/23-anhaengen-waehrend-des-neuladens.md) | Anhängen während des Neuladens: Das Terminal bleibt vermutlich leer | bug | – |
| [terminal/24](../../terminal/issues/24-terminal-bleibt-beschaeftigt.md) | Ein Terminal bleibt „beschäftigt“, wenn der Prozess das harte Beenden überlebt | bug | – |

## Welle 1: Leitplanken

Was danach kommt, sind größere Umbauten. Die Tore sollen vorher halten: fallow, Lint, Typen, Tests, Paket.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [quality/24](../../quality/issues/24-fallow-blockierend-fuer-toten-code-und-zyklen.md) | fallow blockierend für toten Code und Zyklen; `fallow audit` vor der Abnahme | task | – |
| [quality/26](../../quality/issues/26-fallow-grenzen-einrichten.md) | fallow: Grenzen der Architektur einrichten | task | – |
| [quality/27](../../quality/issues/27-fallow-falsche-spitzenreiter.md) | fallow: `runCase` vereinfachen, Migrationsskripte einordnen | task | – |
| [quality/28](../../quality/issues/28-typbasierte-lint-regeln.md) | Typbasierte Lint-Regeln: vergessene Promises und unvollständige `switch` | task | – |
| [quality/29](../../quality/issues/29-luecken-der-import-und-globals-regeln.md) | Lücken der Import- und Globals-Regeln schließen; Deckel für die Unterdrückungen | task | – |
| [quality/30](../../quality/issues/30-grenze-fuer-main-keine-adapter.md) | Grenze für `main`: keine Adapter, kein `node:fs` außerhalb der Adapter | task | – |
| [quality/31](../../quality/issues/31-compiler-schalter-only-sperre-coverage-untergrenze.md) | Compiler-Schalter, Sperre für `.only`, Untergrenze für Coverage | task | – |
| [security/03](../../security/issues/03-electron-fuses.md) | Electron-Fuses setzen und im Paket prüfen | task | – |
| [testarchitektur/54](../../testarchitektur/issues/54-test-pty-und-test-web-in-check-full-und-ci.md) | `test:pty` und `test:web` laufen in `check:full` und in CI | task | `infrastructure/13` |
| [security/04](../../security/issues/04-abhaengigkeiten-exakt-und-upgrade-ablauf.md) | Abhängigkeiten exakt festlegen; Ablauf für Upgrades; Vorabversionen als Risiko führen | task | – |
| [testing/22](../../testing/issues/22-fixtures-ein-ort-und-erwartete-werte-als-daten.md) | Fixtures: ein Ort, erwartete Werte als Daten | task | – |
| [testing/23](../../testing/issues/23-e2e-treiber-vollenden.md) | E2E-Treiber vollenden: kein `cdp`, keine Electron-Griffe im Geschirr, `host` mit Typen | task | – |
| [51](../issues/51-tauri-bereitschaft-und-ticketstaende-richtigstellen.md) | Review „Tauri-Bereitschaft“ und Ticketstände richtigstellen | task | – |

## Welle 2: Echte Nähte

Die Nähte, an denen sich entscheidet, ob ein zweites Backend von Tests abgenommen werden kann: Datei-Port, PTY, Transport, Fenster, Beenden, Wächter.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [52](../issues/52-datei-port-relative-eintraege-und-version.md) | Datei-Port: relative Einträge, Version, `update`, geschlossene Gründe | task | `reliability/03` |
| [53](../issues/53-datei-port-ueber-den-zusammenbau.md) | Datei-Port über den Zusammenbau einspritzen | task | `52` |
| [54](../issues/54-explorer-ueber-den-datei-port.md) | Explorer liest und löscht über den Datei-Port | task | `52`, `dateien/25` |
| [55](../issues/55-konformitaet-des-datei-ports-als-daten.md) | Konformität des Datei-Ports als Daten | task | `52`, `testing/22` |
| [56](../issues/56-pfad-enthaltensein-windows-faltung-und-namensregeln.md) | Pfad-Enthaltensein: Windows-Faltung, fehlende Zeilen, Namensregeln | task | – |
| [57](../issues/57-pty-port-offene-zusagen-und-startmarke-als-daten.md) | PTY-Port: offene Zusagen festlegen; Startmarke als Daten | task | – |
| [58](../issues/58-pty-konformitaet-gegen-die-echten-adapter.md) | PTY-Konformität gegen die echten Adapter | task | `57`, `quality/27` |
| [59](../issues/59-transport-zusagen-fehlerform-konformitaet.md) | Transport: Zusagen festschreiben, eine Fehlerform, Konformitätssuite | task | – |
| [60](../issues/60-fake-transport-typisiert-gegen-den-vertrag.md) | Fake-Transport: typisiert und geprüft gegen den Vertrag | task | `infrastructure/13` |
| [61](../issues/61-fenster-register-als-port.md) | Fenster-Register als Port; `WindowRef` aus den Funktionen | task | – |
| [62](../issues/62-seiten-ueberall-nach-id.md) | Seiten überall nach `page.id` | task | – |
| [reliability/08](../../reliability/issues/08-ein-ablauf-fuer-das-beenden.md) | Ein Ablauf für das Beenden: die Rückfrage als erster Schritt | task | `reliability/05` |
| [performance/01](../../performance/issues/01-waechter-port-ohne-dauer-polling.md) | Wächter-Port: kein Dauer-Polling, `rescan` bei verlorenen Ereignissen | task | – |
| [63](../issues/63-canvas-vorschauen-nicht-in-einem-ereignis.md) | Vorschauen der Canvas nicht mehr in einem Ereignis | task | – |

## Welle 3: Zusammenbau und Vertrag

Braucht die Ports aus Welle 2. Macht die Hülle des Hauptprozesses testbar; das räumt auch die meisten fallow-Befunde im Hauptprozess ab.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [64](../issues/64-zusammenbau-mit-app-shell-port.md) | Zusammenbau mit `AppShell`-Port: testbar und mit einem Abbau | task | `61`, `reliability/08` |
| [65](../issues/65-keine-setter-auf-modulebene.md) | Keine `provide…`- und `init…`-Setter mehr | task | `64`, `53` |
| [66](../issues/66-ausgaben-und-ereignisse-als-schemas.md) | Ausgaben und Ereignisse als Schemas; ADR 0002 neu fassen | task | `60` |
| [67](../issues/67-follow-value-und-stand-zaehler.md) | `followValue`: ein Weg für „Anfangswert holen, dann folgen“ | task | `59` |
| [68](../issues/68-vertrag-aufraeumen.md) | Vertrag aufräumen: alle Ereignisse in einer Liste, einheitliche Arten | task | – |
| [69](../issues/69-pty-exit-im-ende-ereignis.md) | `PtyExit` im Ende-Ereignis; der Hinweistext entsteht in der Oberfläche | task | – |
| [70](../issues/70-terminal-lebenszyklus-als-reine-funktion.md) | Terminal-Lebenszyklus als reine Funktion; ein Helfer fürs Beenden | task | `69`, `terminal/24`, `57` |
| [71](../issues/71-entscheidungen-von-board-und-einrichtung-nach-shared.md) | Entscheidungen von Board und Einrichtung nach `shared` | task | `52` |
| [72](../issues/72-entscheidungen-von-explorer-und-adaptern-nach-shared.md) | Entscheidungen von Explorer und Adaptern nach `shared` | task | `54` |
| [73](../issues/73-doppelte-text-und-lese-logik-zusammenfuehren.md) | Doppelte Text- und Lese-Logik zusammenführen | task | – |
| [74](../issues/74-publish-und-window-scope-aus-ipc.md) | `publish` und `window-scope` aus `ipc/` herausziehen | task | – |
| [75](../issues/75-adr-hauptprozess-als-duenne-schicht.md) | ADR: der Hauptprozess als dünne Schicht für Ein- und Ausgabe | task | – |

## Welle 4: Oberfläche

Die Oberfläche überlebt einen Wechsel des Backends unverändert, darum lohnt sich das in jedem Fall. Kann neben den Wellen 2 und 3 laufen: Die Tickets berühren `src/renderer`, die anderen `src/main` und `src/shared/contract`.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [user-interface/02](../../user-interface/issues/02-eine-quelle-fuer-die-ansicht-des-hauptbereichs.md) | Eine Quelle für die Ansicht des Hauptbereichs | task | – |
| [user-interface/03](../../user-interface/issues/03-overlay-stapel-und-fenster-tasten.md) | Overlay-Stapel, `useWindowKey` und eine Basis für Dialoge | task | `app-rahmen/34` |
| [77](../issues/77-aenderungen-nur-ueber-stores.md) | Änderungen am Backend nur über Stores | task | – |
| [user-interface/04](../../user-interface/issues/04-ein-modul-fuer-hinweise.md) | Ein Modul für Hinweise | task | – |
| [user-interface/05](../../user-interface/issues/05-befehls-register.md) | Befehls-Register in `shared`: Menüs und Kürzel aus einer Liste | task | `user-interface/03` |
| [user-interface/06](../../user-interface/issues/06-baum-tasten-und-der-letzte-gewinnt.md) | Baum-Tasten der Sessions als reines Modul; ein Helfer „der Letzte gewinnt“ | task | – |
| [performance/02](../../performance/issues/02-nachladen-startzeit-und-budget.md) | Canvas und Konfigurationsdialoge nachladen; Startzeit messen; Budget | task | – |
| [78](../issues/78-schichtbrueche-in-der-oberflaeche.md) | Schichtbrüche in der Oberfläche beheben und per Lint halten | task | – |
| [user-interface/07](../../user-interface/issues/07-seitenleiste-ohne-localstorage.md) | Zustand der Seitenleiste aus `localStorage` in die App-Daten | task | – |
| [user-interface/08](../../user-interface/issues/08-statusmenue-ohne-anchor-positioning-und-webkit-liste.md) | Statusmenü ohne Anchor Positioning; WebKit-Liste und Build-Ziel | task | – |
| [app-rahmen/35](../../app-rahmen/issues/35-barrierefreiheit-baumpositionen-fokusfalle-bewegung.md) | Barrierefreiheit: Positionen im Dateibaum, Fokus im Session-Wähler, weniger Bewegung | task | – |
| [105](../issues/105-versteckte-kopplung-aufloesen.md) | Versteckte Kopplung auflösen: drei Paare, die immer zusammen geändert werden | task | – |

## Entscheidungen für einen Menschen

| Ticket | Titel | Welle |
|---|---|---|
| [quality/25](../../quality/issues/25-entscheidung-komplexitaet-gegen-baseline.md) | Entscheidung: Komplexität und CRAP schon jetzt gegen eine Baseline blockieren? | 1 |
| [security/05](../../security/issues/05-entscheidung-signieren-vor-veroeffentlichung.md) | Entscheidung: Signieren und Notarisieren vor einer öffentlichen Veröffentlichung | 1 |
| [76](../issues/76-entscheidung-ordnerumzug-features.md) | Entscheidung: Ordnerumzug nach `features/` im Hauptprozess und in der Oberfläche | 3 |
| [terminal/25](../../terminal/issues/25-entscheidung-prozessbaum-beenden.md) | Entscheidung: Beendet Minimap den ganzen Prozessbaum eines Terminals? | 3 |

Schon vorhanden und weiter offen: `testarchitektur/52` (CI läuft seit dem 29. November 2026 nicht), `49` (Dateien vom System auf das Fenster ziehen), `prozesse-und-zusammenbau/07` (Funktionen, die es nur in Electron gibt), `testarchitektur/16` (PTY-Port unter Windows abnehmen), `infrastructure/11` (macOS-Paket prüfen).

Im Ticket `dateien/25` steckt eine Wahl mit Folgen, die als Vorgabe getroffen ist: Das Speichern im Editor ersetzt die Datei künftig durch Umbenennen. Ein harter Verweis auf die Datei zeigt danach auf den alten Stand. Wer das nicht will, widerspricht vor der Umsetzung.

## Vorhandene Tickets, die dazugehören

- `testarchitektur/53` (CI unter Linux), `infrastructure/12` (alle E2E-Stufen in CI): hängen an `testarchitektur/52`.
- `48` (Bilder über ein eigenes Schema): wartet auf `dateien/15` und `37`; bis dahin begrenzt ein Ticket der Welle 2 die Größe der Ereignisse.
- `testarchitektur/56` (fallow blockierend) und `testarchitektur/26` bis `38` (ohne `testing/75`) (Tests gegen CRAP-Befunde): 54 der 70 fallow-Befunde vom 8. Dezember sind ungetesteter Code. Die Tickets der Wellen 3 und 4, die Logik aus `compose.ts`, `quit.ts`, `terminals.ts`, `SessionTree.vue` und `TerminalPane.vue` herausziehen, erledigen einen Teil davon; dort abhaken, was entsteht.

## Bewusst nicht Teil

- Listen virtualisieren (Sessions, Leseansicht, Spalten des Boards): im Review nicht als Befund geführt; erst messen.
- Ein Sicherheits-Audit von außen: später.
- `MenuHost` und `WindowHost` als volle Ports: bleiben zurückgestellt wie in der Tauri-Bereitschaft. Das Fenster-Register (Welle 2) und das Befehls-Register (Welle 4) sind die schmalen Vorstufen.
- Der Port für App-Daten wird nicht asynchron: erst, wenn ein Wechsel des Backends ansteht. `update` (Welle 0) macht ihn dafür bereit.
