---
stage: verify
---

# 07: Daten des Ziehens aus `explorer/file-drag.ts` in den Rahmen

**What to build:** Das Modul für die Daten beim Ziehen (Dateien, Sessions, Shells, Felder, neue Karten) zieht in den Bereich `frame`, und die Marken der letzten Züge liegen an einer Stelle statt in fünf `let` auf Modulebene.

**Type:** task

**Status:** ready-for-agent

## Befund

- `src/renderer/src/explorer/file-drag.ts:13`, `:65`, `:66`, `:83`, `:95`: `latest`, `latestSession`, `latestShell`, `latestPane`, `latestNew` sind Zustand auf Modulebene in einem reinen Modul. Er überlebt den Wechsel der Umgebung im selben Fenster und jeden Testfall; Tests können ihn nur über neue Züge überschreiben.
- Nur `src/renderer/src/explorer/explorer-pointer.ts:87` aus dem Explorer nutzt das Modul. Die übrigen Nutzer sind Ablagen und Quellen des Rahmens: `components/frame/EdgeDropZones.vue:11`, `PaneDropZones.vue:14`, `EmptyDropZone.vue:4`, `RightSidebarDrop.vue:4`, `RightSidebarContent.vue:6`, `composables/use-pane-handle.ts:3`, `use-picker-choice.ts:3`, `use-session-tree-drag.ts:2`. Nach der Ordnerregel gehört es in den Bereich, für den es gebaut ist.
- `src/renderer/src/stores/drag.ts:4` hält, was gerade gezogen wird, und importiert die Typen aus `explorer/file-drag.ts`. Zustand des Ziehens steht damit an zwei Stellen.

## Abnahmekriterien

- [x] Das Modul liegt unter `src/renderer/src/frame/` (Name im Ticket), sein Test gespiegelt unter `tests/unit/renderer/src/frame/`.
  - Prüfung: standard · kein Import von `explorer/file-drag` mehr unter `src/` · manual
  - Beleg: test · drag-data.node.test.ts im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Die Marken der letzten Züge liegen an einer Stelle mit Besitzer (Store `drag` oder eine Fabrik, die ein Store hält); kein `let` mehr auf Modulebene in diesem Modul.
  - Prüfung: standard · Modul ohne Zustand auf Modulebene, Tests ohne Rücksetzen über Fälle hinweg · manual
  - Beleg: test · drag.marks.node.test.ts; kein let auf Modulebene in frame/drag-data.ts · f7e1724df
- [x] Ziehen aus Explorer, Raster-Popup, Seitenleiste und Kopfzeile eines Feldes wirkt wie vorher.
  - Prüfung: standard · vier Wege in der echten App gezogen (`npm run live`, eigenes Profil) · manual
  - Beleg: manual · vier Wege in der App gezogen, eigenes Profil, Vergleich mit main (Kommentar); src/ seit cda558bca unverändert; Session-Baum bis Randzone als Test im CI-Lauf 51795536321 „Entwurf grün“ · 68afc9ecd
- [x] `npm run check:fast`, die betroffenen E2E (`node tests/e2e/run.mjs --affected`) und `npm run quality:change` sind grün, ohne neuen Befund; der CI-Lauf am Pull Request ist grün (`Entwurf grün`).
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual
  - Beleg: befehl · quality:change ohne neuen Befund; check:fast grün auf cda558bca; CI-Lauf 51795536321 „Entwurf grün“ mit 254 E2E-Fällen unter Linux; voller npm run check mit 35 837 grünen und 13 roten Tests, die 13 nur auf der Prüfmaschine (Kommentar) · 68afc9ecd

## Comments

- 2026-12-24, nachgeprüft auf `abbbc1c12` und auf `ready-for-agent` gesetzt (Luis: nachprüfen und freigeben). `explorer/file-drag.ts` hält weiter die fünf `let` auf Modulebene (`:13`, `:65`, `:66`, `:83`, `:95`); 16 Dateien unter `src/renderer/src/` importieren das Modul. Der Befund gilt unverändert. Das Modul gehört nach Entscheidung 60 des Plans „App-Rahmen als reine Hülle“ zum Rahmen. Blockiert oberflaechen-architektur/63.
- 2026-12-24, für den Autopilot nachgeführt: Prüfweg nach `AGENTS.md` (schnelle Schleife lokal, CI am Pull Request).
- 2026-12-25, gebaut auf `bb2cbd45f` (Branch `pr-357/oberflaechen-architektur-07`).
  - **Ort:** `src/renderer/src/frame/drag-data.ts`, Test `tests/unit/renderer/src/frame/drag-data.node.test.ts`, beide mit `git mv` umgezogen. Kein Import von `explorer/file-drag` mehr unter `src/` und `tests/` (vorher 17 Dateien unter `src/`). Das Modul importiert nur Typen aus `src/shared`; `NewKind` steht jetzt dort, `sessions/session-picker.ts` holt den Typ von da.
  - **Besitzer:** Die Fabrik `createDragMarks` hält die Marken, der Store `drag` hat sie als `marks`; Modulebene hat kein `let` mehr. `isFileDrag`, `isEdgeDrag`, `terminalTakesDrop` und `shellTakesDrop` sind weiter reine Funktionen. `explorer/explorer-pointer.ts` und `composables/use-shell-drop.ts` bekommen ihre Funktion hereingereicht.
  - **Lebensdauer:** Eine Marke gilt je Fenster, ein neuer Zug ersetzt nur die derselben Art, das Ende eines Zugs lässt sie stehen, alles wie vorher. Neu: Wechselt oder schließt die Umgebung, verfallen alle Marken, denn Pfad, Session, Shell und Feld gelten nur in ihr. Das behebt den Mangel aus dem Befund (`stores/drag.marks.node.test.ts`).
  - **Belege:** 33 Testdateien in vier Gruppen (alle, die Modul oder Store `drag` importieren, dazu Nachbarn) und 24 weitere zu Chat, Session-Baum und Feldern grün; keine `expect(`-Zeile geändert oder entfernt; `vue-tsc` für `tsconfig.web.json` ohne Fehler; `fallow dead-code` und `fallow architecture --cycles` ohne Befund, also kein Importkreis; `tests/lint/rahmen-liste.test.ts` grün.
  - **Offen:** die vier Wege in der echten App (`npm run live`), `check:fast`, E2E, `quality:change` und die CI.
  - **Für die Listen (Tickets 17 und 63):** Fünf Importe aus `components/frame/` in den Explorer fallen weg. `composables/use-native-references.ts` (Sessions) importiert den Store `drag` nicht: `droppedPath` reichen `NativeChat.vue`, das den Store schon hatte, und `RightSidebarEmpty.vue` (Rahmen) über den Composer herein.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei. Nicht geprüft: die vier Wege von Hand in der echten App (`npm run live`); aus Raster-Popup, Seitenleiste und Kopfzeile belegen sie nur Komponententests.
- 2026-12-25, nach dem Review der Haken (`ticket-urteile-rahmen-m1.md`): Kriterien 3 und 4 wieder offen, zurück aus der Prüfspalte. Das Ziehen einer Session aus der Seitenleiste in ein Feld prüft kein Test, und die Prüfzeile verlangt die echte App (TICKET-1); `c1002a6df` war nicht im geprüften Commit (TICKET-2).
- 2026-12-25, die vier Wege in der echten App gezogen (TICKET-1), Produktcode `c5a508a61`, zum Vergleich derselbe Ablauf auf `origin/main` `bd8fa8bdc`. Haken und Status bleiben für das Review.
  - **Aufbau:** `npm run live` unter Linux (Xvfb), eigenes Profil und eigenes `HOME`, Beispielprojekt Nordlicht mit drei nachgestellten Hintergrund-Sessions (nachgebautes `claude`, `attach` aus `terminal-fixture.cjs`). Gezogen hat ein Skript über den DevTools-Port der Live-App, denn `npm run live` hat keinen Befehl zum Ziehen: Maus drücken, bewegen, loslassen, wie in den E2E. Alle `dragstart`, `drop` und `dragend` waren `isTrusted`.
  - **Explorer:** `README.md` auf den rechten Rand des Feldes „Startseite entwerfen“; Vorschau „Rechts öffnen“. Danach zwei Felder je zur Hälfte, rechts `README.md`, aktiv.
  - **Raster-Popup:** „Daneben“, Karte „Navigation abstimmen“ auf den unteren Rand von „Startseite entwerfen“; Vorschau „Unten öffnen“, das Popup beim Ziehen unsichtbar. Danach steht die Session darunter, aktiv, mit laufendem Terminal; das Popup ist zu.
  - **Seitenleiste:** Zeile „Dateiliste überarbeiten“ aus dem Session-Baum auf den oberen Rand von `README.md`; Vorschau „Oben öffnen“. Danach steht die Session über `README.md`, aktiv, mit laufendem Terminal.
  - **Kopfzeile:** `README.md` an der Kopfzeile auf den linken Rand von „Navigation abstimmen“; Vorschau „Links öffnen“. Danach steht `README.md` links daneben, weiter vier Felder, der alte Platz ist an „Dateiliste überarbeiten“ gegangen.
  - **Abbruch:** jeder Weg einmal mit Esc, die Seitenleiste auch mit Loslassen über der Titelleiste. Jedes Mal Anordnung unverändert, keine Randzone, keine Vorschau, Popup zu; der nächste Zug ging.
  - **Vergleich mit `main`:** alle vier Wege, auch die Seitenleiste: Ereignisse, Felder, Lagen und Vorschauen in allen 14 Schritten gleich, keine Fehler in der Konsole der Oberfläche.
  - **Dauerhafter Test:** `SessionTree.link.test.ts`, „eine Session an den Rand eines Feldes ziehen“ (Commit `922aec9ff`): Baum und Randzonen über denselben Stores, losgelassen und abgebrochen. Als Komponententest, weil der Weg keine Grenze überquert, die eine Journey verlangt. Rot gesehen: ohne `startSessionDrag` im Baum scheitert das Loslassen, ohne `fileDragEnded` der Abbruch.
  - **Nicht geprüft:** macOS und Windows; eine Karte für Neues und eine Shell aus dem Popup; der äußere Rand und die rechte Seitenleiste als Ziel; ein Zug durch das Fenstersystem statt über CDP.
- 2026-12-25, zwei weitere Züge aus dem Explorer, auf den Composer. Geprüft hat ein eigener Prüfer der Release-Sitzung, nicht diese Sitzung; Quelle: `release-rahmen-module.md` auf `origin/pr-369/release` (Commit `ac5a27816`), Abschnitt „Nachprüfung: Zugwege zum Composer“. Haken und Status bleiben für das Review.
  - **Stand:** geprüfter Commit `cda558bcae357a6b1881dd0e9326dac73be41795`. Hier nachgesehen: `src/` ist zwischen `cda558bca` und `24bb78bbf` gleich (derselbe Baum `ab3b3a3b7`); geändert sind nur Tickets, `docs/`, Prüfskripte und Tests.
  - **Womit:** E2E-Bau mit nachgebautem Anbieter, echte Mausereignisse unter X11. Nicht die Dev-App, also nicht `npm run live`, das die Prüfzeile von Kriterium 3 nennt.
  - **Composer eines Chats:** wirkt. Der Verweis ist richtig, steht nur einmal da und geht mit der Nachricht mit.
  - **Composer der leeren rechten Leiste:** wirkt. Der Verweis ist richtig; nach dem Senden steht der Chat mit den Bezügen in der Leiste.
  - **Abbruch** mit Esc oder Loslassen daneben: keine Marke bleibt stehen.
  - **Freie Fläche der leeren rechten Leiste:** keine Wirkung, auch vorher nicht; `RightSidebarDrop.vue` nimmt nur Sessions und Shells.
  - **Vergleich:** dieselben Züge auf `f7e1724df` mit gleichem Ergebnis, laut Prüfer also kein Rückschritt durch `c1002a6df`. Mit `main` hat er sie nicht verglichen.
  - **Nicht geprüft:** macOS, Windows, zwei Felder nebeneinander; ein echter Anbieter.
  - **Folgetickets**, alle schon auf `f7e1724df`: native-agent-sessions/113 (Meldung beim Ordner, REL-80), 114 (keine Zielmarke, REL-81), 115 (verdeckte Randzonen, REL-82) und 116 (Aufwand ragt heraus, REL-83).
- 2026-12-25, Kriterien 3 und 4 belegt auf `68afc9ecd` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51795536321 „Entwurf grün“), vom Review bestätigt, und in die Prüfspalte gestellt.
  - Voller `npm run check` des Reviews auf diesem Commit: 35 837 Tests grün, 13 rot. Die 13 scheitern nur auf der Prüfmaschine (Lauf als root, gesetzte Git-Variablen) und sind im CI-Lauf grün. Der Lauf ist damit nicht als Ganzes grün.
  - Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; der Lauf in der CI fährt nur das Betroffene unter Linux. `Entwurf grün` gibt keinen Merge frei.
