# Architektur: Soll und Ist mit Hotzones

Stand 23. Dezember 2026, auf `914837243`. Die Frage: Wo weicht der Code von der Zielarchitektur ab, und welche Stellen brauchen zuerst Verbesserung?

Soll: [architecture.md](../architecture.md), [Zielarchitektur](spec.md), [ADR 0015](../adr/0015-hauptprozess-als-duenne-schicht.md), [ADR 0021](../adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md) und [ADR 0027](../adr/0027-ereignisse-als-typisierter-strom-mit-journal.md). Das Ist ist aus dem Code gelesen, nicht im laufenden Betrieb gemessen.

## Ergebnis

Die Schichten halten: `fallow architecture --boundaries` läuft mit `.fallowrc.jsonc` und mit `.fallowrc.main.jsonc` ohne Befund, und nur fünf Dateien stehen in `eslint-suppressions.json`. Der Bedarf liegt dort, wo kein Werkzeug prüft, und in wenigen Dateien, durch die viele Änderungen laufen.

Vorgeschlagene Reihenfolge:

1. **App-Daten absichern (3).** Kleiner Eingriff. Nach einem Stromausfall oder wenn jemand die Datei mit BOM speichert, können Einstellungen verloren gehen.
2. **Zusammenbau entlasten (9, 1).** `compose.ts` ist die meistgeänderte Datei und hat noch zwei Codezeilen Platz.
3. **Store `view` teilen (10).** 140 Dateien der Oberfläche importieren ihn.

## Schichten

```mermaid
flowchart TB
  subgraph F["Fenster"]
    K["Komponenten"] --> C["Composables"] --> S["Stores (10)"] --> A["API-Zugang"]
  end
  A <--> V["Vertrag und Preload"]
  V <--> R
  subgraph H["Hauptprozess"]
    R["Router und Routen (2)"] --> U["Funktionen (5, 6, 11)"] --> P["Ports"]
    AD["Adapter"] --> P
    E["Kern-Erweiterungen (7, 8)"] --> R
    E --> U
    U --> D["App-Daten: Port und Adapter (3)"]
    Z["Zusammenbau (1, 9)"] --> E
    Z --> D
  end
  G["Domäne in src/shared (4): jede Schicht darf sie importieren"]
```

Die Zahlen verweisen auf die Hotzones.

## Hotzones

**Abweichung:** Der Code widerspricht dem Soll. **Fehlt noch:** Das Ziel ist nicht erreicht. **Druckstelle:** Die Regel ist erfüllt, aber mit wenig Spielraum.

| Nr. | Art | Soll | Ist | Ticket |
| --- | --- | --- | --- | --- |
| 1 | Abweichung | Der Zusammenbau steckt nur zusammen (ADR 0015) | `src/main/app/aggregate-sessions.ts` (203 Zeilen) und `workflow-session-delivery.ts` (187) entscheiden selbst; für `app/` prüft kein Werkzeug das | [prozesse-und-zusammenbau/04](../../.scratch/prozesse-und-zusammenbau/issues/04-fachlogik-aus-dem-zusammenbau.md) |
| 2 | Abweichung | Routen reichen nur weiter (ADR 0015) | `seedSet` und `rootProblem` liegen in `src/main/ipc/routes/workflow.ts`; drei Einmal-Freigaben lesen je selbst die Uhr (`extension-flow.ts`, `terminal-focus.ts`, `ideation.ts`) | [vertrag-und-ipc/04](../../.scratch/vertrag-und-ipc/issues/04-einmal-freigaben-aus-den-routen.md), [05](../../.scratch/vertrag-und-ipc/issues/05-entscheidungen-aus-der-route-des-boards.md) |
| 3 | Abweichung | Ergebnisse statt Ausnahmen; Speichern übersteht Abstürze | Am Port `AppData` wirft `read`, und `update` gibt nichts zurück; `json-file.ts` schreibt ohne `flush` und hält eine Datei mit BOM für kaputt | [daten-und-persistenz/02](../../.scratch/daten-und-persistenz/issues/02-app-daten-mit-flush-und-bom.md), [03](../../.scratch/daten-und-persistenz/issues/03-app-data-meldet-ergebnisse.md) |
| 4 | Abweichung | Der Vertrag baut auf der Domäne auf | 58 Dateien der Domäne importieren aus `src/shared/contract/`, 26 davon außerhalb der Ordner für Erweiterungen; `workflow` und `git` importieren sich gegenseitig; fallow führt Domäne und Vertrag als eine Zone | [geteilte-domaene/04](../../.scratch/geteilte-domaene/issues/04-domaene-ohne-vertrag.md), [06](../../.scratch/geteilte-domaene/issues/06-ordnung-von-shared.md) |
| 5 | Abweichung | Funktionen nutzen keine Adapter und kein `node:fs` | Vier Dateien mit eingetragener Ausnahme: `open-environment.ts`, `logger.ts`, `sessions.ts`, `session-list.ts` | [kern-und-ports/04](../../.scratch/kern-und-ports/issues/04-umgebung-oeffnen-ohne-node-fs.md), nur für die erste |
| 6 | Abweichung | Tatsachen kommen als Ereignis (ADR 0027) | `autopilot-decisions.ts` und `autopilot-questions.ts` fragen alle 1,5 Sekunden nach | [architecture/138](../../.scratch/architecture/issues/138-rest-ein-weg-fuer-meldungen.md) |
| 7 | Fehlt noch | Eine API für Kern und Nutzer (ADR 0021) | 120 einzeln begründete Freigaben auf `core` in `tests/lint/core-glieder-erlaubt.ts`, davon 29 bei der Inbox | [erweiterungen/38](../../.scratch/erweiterungen/issues/38-glieder-von-core-in-die-api-heben.md) |
| 8 | Fehlt noch | Antworten auf Interaktionsseiten erreichen die Session | Der Port `InteractionReach` ist mit `NO_REACH` verdrahtet (`src/main/ipc/plugins/interactions/parts.ts:172`) | [Pull Request 343](https://github.com/MichaelKayos/Minimap/pull/343) |
| 9 | Druckstelle | Eine neue Funktion berührt wenige Dateien | 483 von 4.261 Commits (11 %) ändern `compose.ts`, `routes/all.ts`, `host-parts.ts` oder `app-parts.ts`; rund 17 Namen in `compose.ts` werden vor ihrer Deklaration verwendet, alle erst in Rückrufen | [prozesse-und-zusammenbau/02](../../.scratch/prozesse-und-zusammenbau/issues/02-routen-abhaengigkeiten-aus-compose.md), [03](../../.scratch/prozesse-und-zusammenbau/issues/03-reihenfolge-im-zusammenbau.md) |
| 10 | Druckstelle | Je Aufgabe ein Store | `stores/view.ts` hat rund 73 Glieder und 140 importierende Dateien; `stores/terminals.ts` steht bei 397 Codezeilen und hat 56 | [oberflaechen-architektur/02](../../.scratch/oberflaechen-architektur/issues/02-view-store-nach-aufgabe-teilen.md), [03](../../.scratch/oberflaechen-architektur/issues/03-terminals-store-platzieren-abtrennen.md) |
| 11 | Druckstelle | Höchstens 400 Codezeilen je Datei | 30 Dateien haben 380 oder mehr, 14 davon in den Funktionen, vor allem Sessions, Terminal, Inbox und Autopilot | [kern-und-ports/08](../../.scratch/kern-und-ports/issues/08-schnitt-des-ordners-git.md), nur für Git |

## Stand 24. Dezember 2026

Pull Request 344 setzt die drei vorgeschlagenen Schritte um. Die Tabelle oben zeigt weiter den Befund vom 23. Dezember.

| Nr. | Jetzt | Offen |
| --- | --- | --- |
| 1 | Jede Datei in `src/main/app/` ist eingeordnet, die Regel für Logik zwischen zwei Funktionen steht in [architecture.md](../architecture.md) | Der Umzug: prozesse-und-zusammenbau/16 bis 27 |
| 3 | Der Port meldet Ergebnisse mit Grund; Schreiben mit `flush`, eine Datei mit BOM wird gelesen | – |
| 9 | `compose.ts` baut in fünf Phasen und hat 32 Codezeilen; Vorwärtsverweise verbietet ESLint, 15 echte Kreise stehen mit Grund in `phases/late-parts.ts` | – |
| 10 | `stores/view.ts` ist in vier Stores geteilt, höchstens 29 Glieder je Store | `stores/terminals.ts`: oberflaechen-architektur/03 |

## Meistgeänderte Dateien

Commits je Datei in 14 Tagen, ohne Merges und ohne Übersetzungen. Häufige Änderungen sind kein Fehler; bei Sammeldateien zeigen sie, wie oft parallele Arbeit aufeinandertrifft.

| Datei | Commits | Hotzone |
| --- | ---: | --- |
| `src/main/app/compose.ts` | 278 | 9 |
| `src/main/ipc/routes/all.ts` | 268 | 9 |
| `src/main/app/host-parts.ts` | 133 | 9 |
| `src/renderer/src/components/frame/EnvironmentView.vue` | 88 | – |
| `src/main/ports/app-data.ts` | 78 | 3 |
| `src/shared/contract/index.ts` | 75 | – |
| `src/shared/commands.ts` | 69 | – |
| `src/main/app/app-parts.ts` | 69 | 9 |
| `src/renderer/src/stores/new-session.ts` | 68 | – |
| `src/main/terminal/terminals.ts` | 66 | 11 |
| `src/main/git/worktree-watch.ts` | 66 | 11 |

## Vor der Umsetzung

- **Tickets abgleichen:** `vertrag-und-ipc/05` ist zum Teil schon umgesetzt (`keepsConfigPrompts` ist umgezogen), seine Kriterien sind aber nicht abgehakt.
- **Ohne Ticket:** drei der vier Dateien aus Hotzone 5 und die Dateien an der Grenze außerhalb von Git (Hotzone 11).
- **Codezeilen:** eigene Zählung ohne Leer- und Kommentarzeilen. Sie kann von ESLint um wenige Zeilen abweichen.
