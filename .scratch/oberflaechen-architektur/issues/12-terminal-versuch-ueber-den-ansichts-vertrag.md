---
stage: verify
---

# 12: Versuch: das Terminal über den Ansichts-Vertrag

**What to build:** Ein Wegwerf-Versuch zeigt, ob das Terminal über Kachel, Feld und rechte Leiste durch einen Ansichts-Vertrag geht, ohne dass der Rahmen eine Datei oder einen Behälter eigens für das Terminal braucht.

**Type:** prototype

**Blocked by:** –

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 1 · Entscheidungen 10, 12, 17, 37, 49

**Anforderungen:** A15

Der Code wird verworfen; es zählt der Befund. Er steht vor dem Einfrieren der Host-API und ist deshalb das erste Ticket. Berührt im Versuch: `EnvironmentTerminals.vue`, `EnvironmentView.vue`, `LayoutArea.vue`, `LayoutPane.vue`, `RightSidebarContent.vue`, `use-terminal-slots`.

## Abnahmekriterien

- [x] Auf einem Wegwerf-Branch laufen Session-Terminal und Shell über eine `ViewHost`-Skizze in Kachel, Feld und rechter Leiste; beim Umhängen bleibt dieselbe Instanz bestehen (kein Neuaufbau, der Verlauf im Terminal bleibt).
  - Prüfung: review · Film oder Bildfolge aus `npm run live` im Kommentar · manual
  - Beleg: manuell · Bildfolge aus `npm run live` in der Sitzung gezeigt, Messung je Umzug im Kommentar · 0824373bb
- [x] Bestanden ist der Versuch, wenn `EnvironmentTerminals.vue` und die vier Bühnen-Props `tileSlots`, `shellSlots`, `paneStages`, `sidebarStage` von `EnvironmentView.vue` entfallen. Der Kommentar nennt bestanden oder widerlegt, mit der Datei, an der es hing.
  - Prüfung: standard · Diff des Versuchs gegen die Liste · manual
  - Beleg: manuell · Diff des Versuchs, `git grep` nach Datei und Props ohne Treffer in `src/renderer/src` · 0824373bb
- [x] Der Kommentar hält fest, was der Ansichts-Vertrag dafür braucht: Lebensdauer (verdeckt montiert, Umzug ohne Neuaufbau), was „ein Zuhause je Inhalt“ für das Terminal heißt, und was der Vertrag nicht tragen konnte.
  - Prüfung: review · Liste der Vertragsteile mit Beleg aus dem Versuch · manual
  - Beleg: manuell · Liste „Was der Vertrag braucht“ im Kommentar vom 2026-12-25 · 0824373bb
- [x] Nichts aus dem Versuch landet in `main`; der Branch ist im Kommentar genannt.
  - Prüfung: standard · Kein Commit des Versuchs im Pull Request · manual
  - Beleg: commit · nur auf `pr-357/versuch-terminal`, nicht in `pr-357/entwurf-g5` · 0824373bb

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-24, Person: Der Versuch läuft in einer Sitzung mit dem Nutzer, nicht im Lauf des Orchestrators (Entscheidungen 70 und 75).
- 2026-12-25, Versuch: **bestanden** nach Entscheidung 37 (Vorschlag der Sitzung, das Urteil gibt die Person). Branch `pr-357/versuch-terminal` im Fork, Commit `0824373bb`, Basis `6edd5ed01`; er wird verworfen und kommt in keinen Pull Request.
  - **Was entfiel:** `EnvironmentTerminals.vue`, `use-terminal-slots.ts` und die vier Bühnen-Props von `EnvironmentView.vue`. Neu im Rahmen sind nur allgemeine Teile, ohne ein Wort zu Terminal, Shell oder Session: `ViewHost.vue` (Platz), `ViewStage.vue` (Parkfläche), `view-seats.ts` (wer den besten Platz hat), `staged-view.ts` (Typen). Ein Unit-Test meldet einen Zähler ohne Bezug zum Terminal an; er zieht ohne Änderung am Rahmen um und behält seinen Zustand.
  - **Dieselbe Instanz, belegt in der echten App** (`npm run live`, echte PowerShell, nachgebautes Claude): Shell und Session gingen durch Feld, rechte Leiste, Feld, Kachel, Feld. DOM-Knoten und xterm-Objekt blieben gleich, der Verlauf blieb, die Shell behielt ihren Prozess, `attach` lief einmal. Dazu Workspace hinter dem Raster, Tabelle statt Karten und zugeklappte Leiste. Gegenprobe: Ein erzwungener Neuaufbau (`retryAttach`) wird als neue Instanz erkannt. Die unveränderte Basis liefert in allen Schritten dieselben Werte für Platz, Sichtbarkeit und Tastatur.
  - **Fokus, live auf Basis und Versuch gleich:** Nach „Terminal schließen“ (laufendes Programm) mit Abbrechen oder Escape und nach „Umbenennen“ und „Beenden“ der Session hat das Terminal die Tastatur; nach Escape im Menü ⋯ bleibt sie auf ⋯. Nach „Terminal umbenennen“ der Shell bleibt sie auf beiden Ständen auf ⋯, anders als bei der Session.
  - **Prüfungen:** Typen unter `src/` ohne Fehler. E2E: Jobs 03, 05, 06, 11, Raster, Shell unter Last und die echte Stufe, 93 Fälle, 91 grün. Rot sind „Lange Ausgabe …“ in Job 03 und Job 11 (Kopieren mit Strg+C, Zwischenablage bleibt leer); beide sind auf der Basis genauso rot. Die übrigen E2E-Fälle liefen nicht. 9 Unit-Testdateien sind rot, weil sie den alten Aufbau prüfen (gelöschte Dateien, `stage`, `Teleport` in der Komponente); Ticket 48 muss sie umschreiben. `check:push` ist auf dem Wegwerf-Branch rot: Sieben Einträge der Importliste des Rahmens werden frei; neu sind drei Importe innerhalb des Rahmens ohne Klasse (`view-seats`, `staged-views`), keiner in einen Bereich. Dazu importieren `staged-view.ts` und `terminal-views.ts` `vue` in Ordnern für reine Module; der Entwurf (13) muss ihnen einen Ort geben.
  - **Was der Vertrag braucht:**
    1. *Lebensdauer:* Der Bereich nennt die Inhalte, die leben (`kept`), nicht der Platz. Ohne Platz bleibt die Ansicht geparkt. Beleg: `ViewStage.test.ts` mit der Probe-Ansicht; ein echtes Terminal ganz ohne Platz wurde live nicht gezeigt (die Tabelle behält die verdeckte Kachel).
    2. *Neuaufbau nur auf Wunsch des Bereichs:* eine Zahl je Inhalt (`build`). Beleg: `retryAttach`.
    3. *Ein Zuhause je Inhalt:* Mehrere Plätze dürfen sich melden, genau einer bekommt die Instanz: rechte Leiste vor Feld vor eingebettetem Platz (Kachel). Ein Feld in einem verdeckten Tab meldet sich ab, sonst bliebe die Kachel leer.
    4. *Auskunft an die Ansicht:* Region, Element des Platzes und ob der Platz die Tastatur hat. Das Terminal braucht alle drei (Größe, Ablegen, Fokus).
    5. *Mitlaufender Teil des Bereichs* (`follow`): Das Terminal gleicht seine Liste mit den Sessions ab, auch wenn keine Ansicht offen ist.
  - **Was der Vertrag nicht trug, und welches Ticket es löst:** Am meisten hing an `RightSidebarContent.vue`: Die Leiste kennt weiter Shell und Session, ihren Titel, ihr Statuswort, den Aufbau (`StartOverlay`) und die Tasten davor (`typeAhead`); im Versuch wählt sie auch den Typ der Ansicht (36, 37). `LayoutPane.vue` importiert weiter `PaneTerminal` und `ShellPane` und führt Aufbau und Tasten; `StartingSessionPane.vue` liegt weiter im Rahmen (35). Für Aufbau und vorab getippte Tasten nennt noch kein Ticket einen Weg; das gehört in den Entwurf (13). Das Terminal sucht für den Fokus nach `.fullscreen` und `.shell-pane`, also nach Klassen der Hülle; der Vertrag sollte die Hülle des Platzes nennen (13).
- 2026-12-25, Person: Versuch gilt als bestanden; in die Prüfspalte gestellt.
