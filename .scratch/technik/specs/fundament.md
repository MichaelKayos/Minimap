---
title: "Fundament"
description: "Was der Review vom 8. Dezember 2026 fand: Fehler beheben, Leitplanken schließen, Nähte vollenden, Zusammenbau und Oberfläche ordnen."
---

# Fundament

Der Plan setzt den [Review](../../../docs/review/foundation-review.md) vom 8. Dezember 2026 (gegen `1c4c81c`) in Tickets um. Der Review prüfte den Umbau aus [Tauri-Bereitschaft](tauri-readiness.md), die Befunde von fallow und den Vergleich mit Obsidian. Ziel ist ein Stand, auf dem sich gut weiterbauen lässt und von dem aus ein späterer Wechsel zu Tauri ein Tausch des Backends bleibt. [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) gilt weiter; kein Ticket enthält Tauri- oder Rust-Code.

Die Tickets liegen im Bereich des Produkts, den sie ändern: die meisten in `technik`, die zu fallow, Lint und Compiler in `codebase-quality`, einzelne in `dateien`, `app-rahmen` und `terminal`. Jedes nennt unter „Bezug“ den Abschnitt des Reviews.

Die Wellen folgen den Abhängigkeiten. Innerhalb einer Welle lassen sich Tickets nebeneinander bauen, soweit „Blockiert von“ nichts anderes sagt und sie nicht dieselben Dateien ändern.

## Welle 0: Reparieren

Fehler und Lücken bei der Datensicherheit, die heute unter Electron bestehen. Kleine, voneinander unabhängige Änderungen. Dazu gehört, dass CI wieder läuft (`technik/06`, für einen Menschen).

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [technik/95](../issues/95-textschreiber-bedingung-sperre-haltbar.md) | Textschreiber: Bedingung vor jedem Umbenennen, Sperre je Ziel, haltbar | task | – |
| [dateien/25](../../dateien/issues/25-speichern-im-editor-ohne-halbe-datei.md) | Speichern im Editor kann eine leere oder halbe Datei hinterlassen | bug | `technik/95` |
| [technik/96](../issues/96-kaputte-einstellungsdatei-wird-ohne-spur-ersetzt.md) | Eine kaputte Einstellungsdatei wird ohne Spur ersetzt | bug | – |
| [technik/97](../issues/97-beenden-haengt-wenn-die-oberflaeche-nicht-antwortet.md) | Beenden hängt, wenn die Oberfläche nicht antwortet | bug | – |
| [technik/98](../issues/98-nachrichten-handler-fangen-fehler-ab.md) | Nachrichten-Handler fangen Fehler ab; Kopieren meldet sein Ergebnis | task | – |
| [technik/99](../issues/99-bom-macht-json-dateien-unlesbar.md) | Eine JSON-Datei mit BOM gilt als ungültig | bug | – |
| [technik/100](../issues/100-dev-web-haengt-auf-claude-wird-geprueft.md) | `dev:web` bleibt bei „Claude Code wird geprüft“ stehen | bug | – |
| [technik/101](../issues/101-waechter-test-scheitert-unter-last.md) | Test „nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat“ scheitert unter Last | bug | – |
| [app-rahmen/33](../../app-rahmen/issues/33-link-zur-installationshilfe-oeffnet-nichts.md) | Der Link zur Installationshilfe öffnet nichts | bug | – |
| [app-rahmen/34](../../app-rahmen/issues/34-esc-in-rueckfrage-verlaesst-die-leseansicht.md) | Esc in einer Rückfrage verlässt vermutlich auch die Leseansicht | bug | – |
| [terminal/23](../../terminal/issues/23-anhaengen-waehrend-des-neuladens.md) | Anhängen während des Neuladens: Das Terminal bleibt vermutlich leer | bug | – |
| [terminal/24](../../terminal/issues/24-terminal-bleibt-beschaeftigt.md) | Ein Terminal bleibt „beschäftigt“, wenn der Prozess das harte Beenden überlebt | bug | – |

## Welle 1: Leitplanken

Was danach kommt, sind größere Umbauten. Die Tore sollen vorher halten: fallow, Lint, Typen, Tests, Paket.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [codebase-quality/61](../../codebase-quality/issues/61-fallow-blockierend-fuer-toten-code-und-zyklen.md) | fallow blockierend für toten Code und Zyklen; `fallow audit` vor der Abnahme | task | – |
| [codebase-quality/63](../../codebase-quality/issues/63-fallow-grenzen-einrichten.md) | fallow: Grenzen der Architektur einrichten | task | – |
| [codebase-quality/64](../../codebase-quality/issues/64-fallow-falsche-spitzenreiter.md) | fallow: `runCase` vereinfachen, Migrationsskripte einordnen | task | – |
| [codebase-quality/65](../../codebase-quality/issues/65-typbasierte-lint-regeln.md) | Typbasierte Lint-Regeln: vergessene Promises und unvollständige `switch` | task | – |
| [codebase-quality/66](../../codebase-quality/issues/66-luecken-der-import-und-globals-regeln.md) | Lücken der Import- und Globals-Regeln schließen; Deckel für die Unterdrückungen | task | – |
| [codebase-quality/67](../../codebase-quality/issues/67-grenze-fuer-main-keine-adapter.md) | Grenze für `main`: keine Adapter, kein `node:fs` außerhalb der Adapter | task | – |
| [codebase-quality/68](../../codebase-quality/issues/68-compiler-schalter-only-sperre-coverage-untergrenze.md) | Compiler-Schalter, Sperre für `.only`, Untergrenze für Coverage | task | – |
| [technik/102](../issues/102-electron-fuses.md) | Electron-Fuses setzen und im Paket prüfen | task | – |
| [technik/103](../issues/103-test-pty-und-test-web-in-check-full-und-ci.md) | `test:pty` und `test:web` laufen in `check:full` und in CI | task | `technik/100` |
| [technik/104](../issues/104-abhaengigkeiten-exakt-und-upgrade-ablauf.md) | Abhängigkeiten exakt festlegen; Ablauf für Upgrades; Vorabversionen als Risiko führen | task | – |
| [technik/105](../issues/105-fixtures-ein-ort-und-erwartete-werte-als-daten.md) | Fixtures: ein Ort, erwartete Werte als Daten | task | – |
| [technik/106](../issues/106-e2e-treiber-vollenden.md) | E2E-Treiber vollenden: kein `cdp`, keine Electron-Griffe im Geschirr, `host` mit Typen | task | – |
| [technik/108](../issues/108-tauri-bereitschaft-und-ticketstaende-richtigstellen.md) | Review „Tauri-Bereitschaft“ und Ticketstände richtigstellen | task | – |

## Welle 2: Echte Nähte

Die Nähte, an denen sich entscheidet, ob ein zweites Backend von Tests abgenommen werden kann: Datei-Port, PTY, Transport, Fenster, Beenden, Wächter.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [technik/109](../issues/109-datei-port-relative-eintraege-und-version.md) | Datei-Port: relative Einträge, Version, `update`, geschlossene Gründe | task | `technik/95` |
| [technik/110](../issues/110-datei-port-ueber-den-zusammenbau.md) | Datei-Port über den Zusammenbau einspritzen | task | `technik/109` |
| [technik/111](../issues/111-explorer-ueber-den-datei-port.md) | Explorer liest und löscht über den Datei-Port | task | `technik/109`, `dateien/25` |
| [technik/112](../issues/112-konformitaet-des-datei-ports-als-daten.md) | Konformität des Datei-Ports als Daten | task | `technik/109`, `technik/105` |
| [technik/113](../issues/113-pfad-enthaltensein-windows-faltung-und-namensregeln.md) | Pfad-Enthaltensein: Windows-Faltung, fehlende Zeilen, Namensregeln | task | – |
| [technik/114](../issues/114-pty-port-offene-zusagen-und-startmarke-als-daten.md) | PTY-Port: offene Zusagen festlegen; Startmarke als Daten | task | – |
| [technik/115](../issues/115-pty-konformitaet-gegen-die-echten-adapter.md) | PTY-Konformität gegen die echten Adapter | task | `technik/114`, `codebase-quality/64` |
| [technik/116](../issues/116-transport-zusagen-fehlerform-konformitaet.md) | Transport: Zusagen festschreiben, eine Fehlerform, Konformitätssuite | task | – |
| [technik/117](../issues/117-fake-transport-typisiert-gegen-den-vertrag.md) | Fake-Transport: typisiert und geprüft gegen den Vertrag | task | `technik/100` |
| [technik/118](../issues/118-fenster-register-als-port.md) | Fenster-Register als Port; `WindowRef` aus den Funktionen | task | – |
| [technik/119](../issues/119-seiten-ueberall-nach-id.md) | Seiten überall nach `page.id` | task | – |
| [technik/120](../issues/120-ein-ablauf-fuer-das-beenden.md) | Ein Ablauf für das Beenden: die Rückfrage als erster Schritt | task | `technik/97` |
| [technik/121](../issues/121-waechter-port-ohne-dauer-polling.md) | Wächter-Port: kein Dauer-Polling, `rescan` bei verlorenen Ereignissen | task | – |
| [technik/122](../issues/122-canvas-vorschauen-nicht-in-einem-ereignis.md) | Vorschauen der Canvas nicht mehr in einem Ereignis | task | – |

## Welle 3: Zusammenbau und Vertrag

Braucht die Ports aus Welle 2. Macht die Hülle des Hauptprozesses testbar; das räumt auch die meisten fallow-Befunde im Hauptprozess ab.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [technik/123](../issues/123-zusammenbau-mit-app-shell-port.md) | Zusammenbau mit `AppShell`-Port: testbar und mit einem Abbau | task | `technik/118`, `technik/120` |
| [technik/124](../issues/124-keine-setter-auf-modulebene.md) | Keine `provide…`- und `init…`-Setter mehr | task | `technik/123`, `technik/110` |
| [technik/125](../issues/125-ausgaben-und-ereignisse-als-schemas.md) | Ausgaben und Ereignisse als Schemas; ADR 0002 neu fassen | task | `technik/117` |
| [technik/126](../issues/126-follow-value-und-stand-zaehler.md) | `followValue`: ein Weg für „Anfangswert holen, dann folgen“ | task | `technik/116` |
| [technik/127](../issues/127-vertrag-aufraeumen.md) | Vertrag aufräumen: alle Ereignisse in einer Liste, einheitliche Arten | task | – |
| [technik/128](../issues/128-pty-exit-im-ende-ereignis.md) | `PtyExit` im Ende-Ereignis; der Hinweistext entsteht in der Oberfläche | task | – |
| [technik/129](../issues/129-terminal-lebenszyklus-als-reine-funktion.md) | Terminal-Lebenszyklus als reine Funktion; ein Helfer fürs Beenden | task | `technik/128`, `terminal/24`, `technik/114` |
| [technik/130](../issues/130-entscheidungen-von-board-und-einrichtung-nach-shared.md) | Entscheidungen von Board und Einrichtung nach `shared` | task | `technik/109` |
| [technik/131](../issues/131-entscheidungen-von-explorer-und-adaptern-nach-shared.md) | Entscheidungen von Explorer und Adaptern nach `shared` | task | `technik/111` |
| [technik/132](../issues/132-doppelte-text-und-lese-logik-zusammenfuehren.md) | Doppelte Text- und Lese-Logik zusammenführen | task | – |
| [technik/133](../issues/133-publish-und-window-scope-aus-ipc.md) | `publish` und `window-scope` aus `ipc/` herausziehen | task | – |
| [technik/134](../issues/134-adr-hauptprozess-als-duenne-schicht.md) | ADR: der Hauptprozess als dünne Schicht für Ein- und Ausgabe | task | – |

## Welle 4: Oberfläche

Die Oberfläche überlebt einen Wechsel des Backends unverändert, darum lohnt sich das in jedem Fall. Kann neben den Wellen 2 und 3 laufen: Die Tickets berühren `src/renderer`, die anderen `src/main` und `src/shared/contract`.

| Ticket | Titel | Art | Blockiert von |
|---|---|---|---|
| [technik/136](../issues/136-eine-quelle-fuer-die-ansicht-des-hauptbereichs.md) | Eine Quelle für die Ansicht des Hauptbereichs | task | – |
| [technik/137](../issues/137-overlay-stapel-und-fenster-tasten.md) | Overlay-Stapel, `useWindowKey` und eine Basis für Dialoge | task | `app-rahmen/34` |
| [technik/138](../issues/138-aenderungen-nur-ueber-stores.md) | Änderungen am Backend nur über Stores | task | – |
| [technik/139](../issues/139-ein-modul-fuer-hinweise.md) | Ein Modul für Hinweise | task | – |
| [technik/140](../issues/140-befehls-register.md) | Befehls-Register in `shared`: Menüs und Kürzel aus einer Liste | task | `technik/137` |
| [technik/141](../issues/141-baum-tasten-und-der-letzte-gewinnt.md) | Baum-Tasten der Sessions als reines Modul; ein Helfer „der Letzte gewinnt“ | task | – |
| [technik/142](../issues/142-nachladen-startzeit-und-budget.md) | Canvas und Konfigurationsdialoge nachladen; Startzeit messen; Budget | task | – |
| [technik/143](../issues/143-schichtbrueche-in-der-oberflaeche.md) | Schichtbrüche in der Oberfläche beheben und per Lint halten | task | – |
| [technik/144](../issues/144-seitenleiste-ohne-localstorage.md) | Zustand der Seitenleiste aus `localStorage` in die App-Daten | task | – |
| [technik/145](../issues/145-statusmenue-ohne-anchor-positioning-und-webkit-liste.md) | Statusmenü ohne Anchor Positioning; WebKit-Liste und Build-Ziel | task | – |
| [app-rahmen/35](../../app-rahmen/issues/35-barrierefreiheit-baumpositionen-fokusfalle-bewegung.md) | Barrierefreiheit: Positionen im Dateibaum, Fokus im Session-Wähler, weniger Bewegung | task | – |
| [codebase-quality/69](../../codebase-quality/issues/69-versteckte-kopplung-aufloesen.md) | Versteckte Kopplung auflösen: drei Paare, die immer zusammen geändert werden | task | – |

## Entscheidungen für einen Menschen

| Ticket | Titel | Welle |
|---|---|---|
| [codebase-quality/62](../../codebase-quality/issues/62-entscheidung-komplexitaet-gegen-baseline.md) | Entscheidung: Komplexität und CRAP schon jetzt gegen eine Baseline blockieren? | 1 |
| [technik/107](../issues/107-entscheidung-signieren-vor-veroeffentlichung.md) | Entscheidung: Signieren und Notarisieren vor einer öffentlichen Veröffentlichung | 1 |
| [technik/135](../issues/135-entscheidung-ordnerumzug-features.md) | Entscheidung: Ordnerumzug nach `features/` im Hauptprozess und in der Oberfläche | 3 |
| [terminal/25](../../terminal/issues/25-entscheidung-prozessbaum-beenden.md) | Entscheidung: Beendet Minimap den ganzen Prozessbaum eines Terminals? | 3 |

Schon vorhanden und weiter offen: `technik/06` (CI läuft seit dem 29. November 2026 nicht), `technik/89` (Dateien vom System auf das Fenster ziehen), `technik/90` (Funktionen, die es nur in Electron gibt), `technik/91` (PTY-Port unter Windows abnehmen), `technik/45` (macOS-Paket prüfen).

Im Ticket `dateien/25` steckt eine Wahl mit Folgen, die als Vorgabe getroffen ist: Das Speichern im Editor ersetzt die Datei künftig durch Umbenennen. Ein harter Verweis auf die Datei zeigt danach auf den alten Stand. Wer das nicht will, widerspricht vor der Umsetzung.

## Vorhandene Tickets, die dazugehören

- `technik/39` (CI unter Linux), `technik/88` (alle E2E-Stufen in CI): hängen an `technik/06`.
- `technik/87` (Bilder über ein eigenes Schema): wartet auf `dateien/15` und `technik/71`; bis dahin begrenzt ein Ticket der Welle 2 die Größe der Ereignisse.
- `codebase-quality/06` (fallow blockierend) und `codebase-quality/18` bis `31` (Tests gegen CRAP-Befunde): 54 der 70 fallow-Befunde vom 8. Dezember sind ungetesteter Code. Die Tickets der Wellen 3 und 4, die Logik aus `compose.ts`, `quit.ts`, `terminals.ts`, `SessionTree.vue` und `TerminalPane.vue` herausziehen, erledigen einen Teil davon; dort abhaken, was entsteht.

## Bewusst nicht Teil

- Listen virtualisieren (Sessions, Leseansicht, Spalten des Boards): im Review nicht als Befund geführt; erst messen.
- Ein Sicherheits-Audit von außen: später.
- `MenuHost` und `WindowHost` als volle Ports: bleiben zurückgestellt wie in der Tauri-Bereitschaft. Das Fenster-Register (Welle 2) und das Befehls-Register (Welle 4) sind die schmalen Vorstufen.
- Der Port für App-Daten wird nicht asynchron: erst, wenn ein Wechsel des Backends ansteht. `update` (Welle 0) macht ihn dafür bereit.
