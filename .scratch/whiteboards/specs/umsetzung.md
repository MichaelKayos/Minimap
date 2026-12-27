# Whiteboards · Umsetzungslauf ab 17. Dezember 2026

Orchestrierter Lauf (`implement-feature`) über alle 45 freigegebenen Tickets aus [Übergabe](uebergabe.md). Branch `feature/whiteboards` in `.claude/worktrees/whiteboards`, Start `1f1494f2b` (main `ae3bbea95` + `codex/whiteboards`). Am Ende wird `feature/whiteboards` in `codex/whiteboards` (PR 79) gemergt. Nicht gebaut: Bibliothek 11, Canvas 27–30 (Clarify), Canvas 34 (needs-triage).

Innerhalb des Laufs gilt ein in `feature/whiteboards` gemergtes Ticket als gebaut für seine Nachfolger.

## Wellen

| Welle | Tickets |
|---|---|
| 1 | B02, B06 |
| 2 | C01 |
| 3 | C07, B03 |
| 4 | C04, C02, B04 |
| 5 | V01, B05 |
| 6 | B07, C03, B08, V02 |
| 7 | B10, C18, V05 |
| 8 | C08, C19, C20, V06 |
| 9 | C31, C21 |
| 10 | C05, C22, C09 |
| 11 | C23, C06, C11, C10, C15 |
| 12 | C26, C12, C16, C33 |
| 13 | C13, C17, C24, C25 |
| 14 | C14, V03, C32 |
| 15 | V04 |
| 16 | V07, B09 |

B = `whiteboards`, C = `whiteboard-canvas`, V = `whiteboard-vorlagen`.

Gegenüber der reinen Blockerfolge verschoben, um Merge-Konflikte zu vermeiden: B07 (teilt die Bezugslogik mit V01), C08 (Fläche und Gesten mit C18), C23 (Knotenrahmen mit C22 und C09), C26 (Modell mit C11), B09 ans Ende (betrifft alle Werkzeuge).

## Dateibesitz

- V01 legt `src/shared/whiteboards/references.ts` an (Bezüge behalten oder neutralisieren); B07 und V07 nutzen sie.
- C03 legt ein versioniertes Erweiterungsmodul für `metadata.minimap` an; C09, C11, C26 und C33 erweitern es.
- C20 besitzt den Formkatalog; C19 liest ihn nur.
- B06 besitzt den Typ des Speicherbereichs; B02 importiert ihn.
- Kataloge `src/shared/i18n/de|en/`, `APP_FILES`, `routes/all.ts`, `compose.ts`, `contract/index.ts`: nur ergänzen.
- Ein Body-Baustein je Knotentyp; Dateien über 400 Codezeilen werden aufgeteilt, nicht verlängert.

## Entscheidungen zu Lücken (vom Nutzer am 17. Dezember 2026 bestätigt)

1. Archiv: Feld `archived` im Index; Speicher in B06, Aktion in B10.
2. Die Bibliothek findet `*.canvas` im Projekt automatisch. Der Index `.minimap/whiteboards/index.json` (persönliche Boards im Profil) hält nur Metadaten wie Gruppen, Archiv und Vorlagen.
3. B02 gilt mit leerer Übersicht und Leerzuständen als erfüllt.
4. B03 filtert bis B04 nur nach „Alle“ und „Ohne Gruppe“.
5. C19 zeigt „Beziehung“ deaktiviert, bis C11 sie freischaltet.
6. Kriterien, die spätere Tickets brauchen (C07 „Aufträge“, V01/V02 Regeln und Arbeitsvorlage), werden nach diesen Tickets geprüft.
7. C05 nutzt die vorhandenen Gruppenknoten von JSON Canvas.
8. Der Board-Chat in C31 geht an den Standardanbieter wie der Workflow-Assistent (`routes/workflow-assistant.ts`).
9. Eine Zuweisung in C16 ist eine Inbox-Nachricht über die vorhandene Zustellung.
10. V07 tauscht eine neutralisierte `.canvas`-Datei aus; der Import erfolgt über den Erstellen-Dialog.

## Stand

| Welle | Stand |
|---|---|
| 1 | B02, B06 gemergt; Bereichstyp aus B06 vereinheitlicht. MainPages-Ladetest schlägt schon ohne den Lauf fehl. |
| 2 | C01 gemergt: gemeinsamer Dokumentspeicher `stores/canvas-documents.ts`, `WhiteboardEditor.vue`, Store `whiteboard-library`. |
| 3 | C07, B03 gemergt (Konflikt in `WhiteboardsPanel` von C07 gelöst). Kein Zurück-Knopf mehr: `stores/whiteboard-editor.ts` fragt das offene Board. Menügruppe `src/shared/whiteboards/menu-commands.ts`. |
| 4 | C04, B04, C02 gemergt. Bezüge unter `minimap.ref` (`shared/canvas/source-ref.ts`), Gruppen über `index-store.ts`/`index-groups.ts`, Erstellen-Dialog `WhiteboardCreateDialog.vue` (schreibt keinen Indexeintrag). check:fast: Lastausfälle (Inbox, Studio, `preview-watch`, `recent-items`), einzeln grün. |
| 5 | B05, V01 gemergt. Pins und Reihenfolge je Ansicht in `whiteboard-views.json` (`views.ts`, `priority.ts`), Schlüssel ist die Bibliotheks-ID. Vorlagen unter `.minimap/whiteboards/templates/` bzw. `templates/` im Profil, Übertragungsregeln in `shared/whiteboards/references.ts`. „Als Vorlage sichern“ nur im Kachelmenü. |
| 6 | C03, V02, B08, B07 gemergt (B07 mit Konflikt in `library.ts` und den i18n-Indizes, beide Seiten behalten). Die Board-Vorschau zeichnet auch Striche. Erweiterung `metadata.minimap` versioniert in `shared/canvas/minimap-extension.ts`, Striche in `strokes.ts`. Vorlage verwenden über `library-template-use.ts`. Seitenleiste mit `use-whiteboard-sidebar.ts`/`use-whiteboard-navigation.ts`, Zeilen `board:<id>`. Übertragen über `library-transfer.ts`/`transfer-policy.ts`. Offen fürs Review: Ziel-Zeile im Erstellen-Dialog (V02), Live-Prüfung der Pin-Höhe (B08), Lint-Regel `ergebnisformen` nennt `WhiteboardCreateResult`/`WhiteboardGroupResult`/`WhiteboardMetaResult`. |

## Pause (18. Dezember 2026)

Auf Wunsch des Nutzers angehalten; der Stand ist nach `codex/whiteboards` gepusht (PR 79 bleibt Entwurf, bis sein Umfang gebaut und geprüft ist).

Seit [Entscheidung 7](gemeinsames-system.md) liefert PR 79 zuerst die 14 gebauten Tickets; Canvas 18, Vorlagen 05 und alle übrigen folgen in eigenen PRs.

- Gebaut und gemergt: Wellen 1–6 (14 von 45 Tickets, `stage: build`).
- Begonnen, nicht gemergt: C18 (Welle 7) in `.claude/worktrees/wb-C18` (Branch `feature/whiteboards-C18`) und V05 (Welle 7) in `.claude/worktrees/wb-V05` (Branch `feature/whiteboards-V05`); Zwischenstand dort als WIP-Commit.
- Weiter in eigenen PRs: C18 und V05 auf ihrem WIP-Stand (vorher den Stand von PR 79 in ihren Branch mergen), dann B10, danach Wellen 8–16 laut Tabelle oben.
- Ablauf für PR 79: Review über die 14 Tickets, Befunde beheben, lokale Schnellprüfung, Haken setzen, `stage: verify`. Die übrigen Tickets durchlaufen dieselbe Prüfung in ihrem PR.
- Danach: `feature/whiteboards` nach `codex/whiteboards`, `main` einmergen (kein Rebase, kein Force-Push), pushen, Entwurf aufheben, CI grün. Nach `main` nur auf Ansage des Nutzers.
- Bekannte Lastausfälle in `check:fast` (Inbox, Studio, Git-Panel, `preview-watch`, `workflow/templates`): einzeln grün; am Ende gegen den Branch-Start `1f1494f2b` abgleichen.
- C18 offen (Stand `281be4d21`): (1) Zwei-Klick-Verbinden bricht bei 1 px Bewegung ab, `connectionDragThreshold: 4` und Abbruch nur bei echter Zieh-Verbindung; (2) Escape beim Ziehen setzt Knotenpositionen zurück; (3) Auswahlrechteck nur auf Boards, Workflow-Fläche ohne die neuen Vue-Flow-Einstellungen (Test in `CanvasSurface.test.ts`); (4) Ansage „Verbunden“ nutzen oder streichen, Schnellleiste beim Aufziehen ausblenden; WIP-Commit danach sauber benennen. Bekannt aus C03: `use-canvas-ink.ts:274` verletzt die Lint-Regel `ownWindowKeys`.
- V05 fertig bis auf Prüfung (Stand `b66f82e47`): `check:fast` einmal sauber durchlaufen lassen, dann mergen. Konflikt mit B10 in `use-whiteboard-sidebar.ts` erwartet (`boardGroups(...)`, `withTemplates`).
