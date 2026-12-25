# 90: Direkte Importe aus dem Kern: interactions und canvas

**What to build:** Die Haupt-Teile von `interactions`, `canvas` importieren nichts mehr aus dem Kern: Was die Ausnahmeliste für sie noch nennt, geht über einen Host-Dienst, einen eigenen Port oder eine Operation (E140).

**Type:** task

**Blocked by:** 64, 57, 72, 68, 58, 83, 84, 85, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 140

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Die Erhebung nennt für `interactions` `createPrototype` und `prototypeEntry` aus `src/main/studio`, für `canvas` die Vorschau-Funktionen aus `src/main/explorer` und seit Pull Request #79 `createCanvasFile`, `findBoards` und `whiteboardLocation` aus `src/main/whiteboards` (gerufen in `src/main/ipc/plugins/canvas/library/library.ts`; drei weitere Dateien dort importieren nur den Typ). Empfehlung: Die reinen Teile (Auswahl der Ordner, freier Name) ziehen nach `src/shared/whiteboard/`, mit einer dort erklärten kleinen Schnittstelle für Auflisten, Lesen und Anlegen; die Erweiterung erfüllt sie mit dem Dienst `files`, damit die Sperre gilt, das schnelle Zeichnen mit dem Port. Ganz umziehen können die Funktionen nicht: Sie nehmen `EnvironmentFiles` aus `src/main/ports` und `PARALLEL_READS` aus `src/main/environment`, und `src/shared` importiert nichts aus `src/main`. Trägt der Weg nicht, steht das unter `## Comments` (Kriterium 2). E140 nennt nur Dienst, Port und Operation; geteilter Code in `src/shared` ist kein Import aus dem Kern. Der Ordner `src/main/interaction-mcp` steht heute nicht in `scripts/quality/plugin-removal.json` und gilt als Kern; auf #351 liegen dort 18 Dateien, darunter `stored-controller.ts` und `settings.ts`. Empfehlung der Einordnung: zur Erweiterung, weil der Speicher nur Interaktionsseiten hält. Den Umfang zeigt erst die Ausnahmeliste; ist er mehr als eine Session, wird das Ticket je Erweiterung geteilt. E137 nennt keinen Dienst für das Senden an Fenster (`page/publish`, `page/connection-scope`, `routes/window`). Empfehlung: Was an Fenster geht, wird ein Ereignis des Katalogs oder ein eigenes Ereignis der Erweiterung, kein zwölfter Dienst.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Die Ausnahmeliste aus 64 hat für `interactions`, `canvas` keinen Eintrag mehr; jeder frühere Import geht über den Weg, den die Liste als Ziel nennt.
  - Prüfung: standard · Lauf des Regeltests mit der kürzeren Liste · manual
- [ ] Braucht ein Import einen Dienst, den E137 nicht nennt, wird er nicht gebaut: Er steht mit Grund unter `## Comments`, und das Ticket bleibt dafür offen.
  - Prüfung: review · Kommentar im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `interactions`, `canvas`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] Der Verbleib von `src/main/interaction-mcp` ist entschieden und umgesetzt: Der Ordner steht in der Liste eigener Dateien von `interactions` (`scripts/quality/plugin-removal.json`), oder er bleibt Kern, und die Erweiterung erreicht den Speicher der Interaktionsseiten dann über Operationen statt über den eigenen Port `interactionStore`. Die Wahl steht mit Grund unter `## Comments`.
  - Prüfung: review · Probe „Entfernen“ für `interactions`; Kommentar im Ticket · manual
- [ ] `canvas` importiert nichts aus `src/main/whiteboards`. Speicherort, Suche und Anlegen haben weiter genau eine Umsetzung, die Bibliothek und schnelles Zeichnen teilen; das schnelle Zeichnen läuft auch, wenn `canvas` aus oder entfernt ist.
  - Prüfung: standard · Regeltest aus 64; bestehende Tests beider Wege; Probe „Entfernen“ für `canvas` · manual

## Comments
