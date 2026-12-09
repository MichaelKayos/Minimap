---
stage: verify
---
# 112: Konformität des Datei-Ports als Daten

**What to build:** Die Tests für Lesen und Schreiben des Datei-Ports sind TypeScript mit `vi.mock`. Eine zweite Implementierung kann sie nicht wiederverwenden. Die Fälle werden Daten, und ein Läufer führt sie gegen eine Fabrik des Adapters aus.

**Type:** task

**Blocked by:** 109, 105

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Je Fall: Ausgangsbaum (Dateien, Verweise, Modi), Aufruf, erwartetes Ergebnis und erwarteter Baum danach. Muster: `resolve.json` (Baum plus Fälle).
- Der Läufer nimmt eine Fabrik `(root) => EnvironmentFiles` und einen Temp-Ordner; heute läuft er gegen den Node-Adapter.
- Abgedeckt: lesen (fehlt, Ordner, zu groß, kein Text, BOM, CRLF), schreiben (`version`, `absent`, `any`, geändert), `update`, anlegen, entfernen, auflisten, Verweise nach außen und zurück.
- Der Kommentar in `71` sagt, Pfade hinaus und zurück zählten nicht mehr; der Fall `link-out/back/a.ts` in `resolve.json` wird als Eintrag aufgelöst. Klären, was gelten soll, und Fall oder Kommentar berichtigen.

## Abnahmekriterien

- [x] Die Fälle liegen als JSON im gemeinsamen Fixture-Ordner.
- [x] Der Läufer ist nach einer Fabrik parametrisiert und läuft in `npm test` gegen den Node-Adapter.
- [x] Der Fall „hinaus und zurück“ ist entschieden und dokumentiert.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
- 2026-12-09, umgesetzt (fund/technik-112). Neu: `fixtures/files/conformance-cases.json` (Bäume und Fälle), Läufer `tests/files/conformance.ts` (`environmentFilesConformance(name, create)`), Baumhelfer `tests/files/tree.ts`, Aufruf `tests/unit/main/adapters/node-files/conformance.test.ts` mit `() => environmentFiles`. Der Läufer führt auch die Fälle aus `fixtures/files/resolve.json` (`resolve`, `checkReference`) über die Fabrik aus; `resolve.test.ts` behält nur die Fälle, die den Adapter betreffen (Umgebung hinter einem Verweis, `../ENV`, kein Text), und legt dafür einen kleinen Baum selbst an.
- Aufbau: Je Fall ein frischer Temp-Ordner mit `env` (Umgebung) und `out`; Ausgangsbaum (benannt oder inline), Aufrufe der Reihe nach mit Methode, Argumenten und erwartetem Ergebnis als JSON, danach der Baum (ohne `after`: unverändert). `version`, `identity` und `stamp` bleiben undurchsichtig: `$v` im Ergebnis bindet den Wert oder verlangt denselben, `!$v` einen anderen, in Argumenten steht `$v` für den gebundenen Wert. 28 Fälle: lesen (fehlt, Ordner, zu groß, kein Text, BOM, CRLF, draußen, gleicher Inhalt gleiche `version`), `readBytes` (ganz, `start`), `writeText` (`version`, `absent`, `any`, geändert, Rechte, über Verweise), `update`, `createExclusive`, `makeFolder` (mit `parents`), `remove` (Verweise, rekursiv), `probeMove`, `list` (mit `links`), `kind`, `stat`, `checkReference`, Weg hinaus und zurück.
- Entschieden: „hinaus und zurück“. Es gilt, wie `resolve` es tut: Geprüft wird der aufgelöste Ordner, benutzt genau das aufgelöste Ziel (kein Spalt zwischen Prüfen und Benutzen), darum bleibt `link-out/back/a.ts` ein Eintrag. Abgelehnt: jedes `..`, das den Pfad, wie er dasteht, hinausführt, und ein Verweis als letztes Glied in einem Ordner draußen (`hinaus/zurueck` ist `outside`, `hinaus/zurueck/b.md` ein Eintrag). Der Satz in `71` war falsch und ist dort berichtigt; die Begründung steht im `$comment` von `resolve.json` und als Fall in `conformance-cases.json`.
- Abweichungen vom Entwurf: (1) Die Fälle von `fixtures/files/text-files.json` (`writeTextAt`, Störungen über `vi.mock` von `link`/`rename`/`writeFile`) bleiben TypeScript-Läufer gegen den Adapter: Sie prüfen die Schreibtechnik des Node-Adapters (Temp-Datei, hartes Verweisen, Aufräumen), nicht den Port; eine zweite Implementierung hat diese Funktionen nicht. Der Port-Vertrag dazu (Bedingungen, Rechte, Verweise) steht jetzt in den neuen Fällen. (2) Nicht über die Fabrik: `writing`, `readTextAt`, `folderAt` (absolute Pfade oder Zustand des Adapters, nicht Teil der Fälle als Daten). (3) Fehler einjagen (`locked` durch fremde Sperre, `changed` durch Schreiben dazwischen in `update`) lässt sich nicht datenförmig und adapterneutral beschreiben; das bleibt in `text-files.test.ts`.
- Gefunden, nicht geändert: `remove` auf einen nicht leeren Ordner ohne `recursive` liefert im Node-Adapter `failed` (der Port sagt dazu nichts; `not-a-file` läge nahe). Der Fall steht darum nicht in der Tabelle. Ein Ticket, wenn der Vertrag es festlegen soll.
- Der Fake `tests/fakes/memory-files.ts` ist nur lesend und läuft darum nicht durch die Suite; wenn er mehr kann, genügt `environmentFilesConformance('Speicher', …)`, die Bäume müssten dann aus den Fällen in den Fake geladen werden (heute Pfad zu Text).
- Nicht geprüft: Windows und macOS. Fälle mit Rechten oder Verweisen tragen `skipOn: ["win32"]`; zusätzlich lässt der Läufer unter Windows jeden Fall aus, dessen Baum einen Verweis auf eine Datei enthält (braucht dort Rechte; vorher legte `resolve.test.ts` sie an, wenn es ging). Ordner-Verweise baut er dort als Junction. Ob die übrigen Fälle unter Windows grün sind, ist nicht gelaufen.
- `npm run check` grün (`VITEST_MAX_WORKERS=1`; 439 Testdateien, 4835 Tests, 15 übersprungen). `npm run quality:change -- --base feature/fundament`: „No issues in 8 changed files“ (erst nach Aufteilen der Läuferfunktionen und Wegfall von `context.skip`; vorher warnte fallow vor Größe, Komplexität und `weakened-tests`).
- Abweichung: Die Fabrik ist `() => EnvironmentFiles` ohne Wurzel; der Port nimmt die Umgebung bei jedem Aufruf, und der Läufer legt je Fall einen eigenen Temp-Ordner an.
