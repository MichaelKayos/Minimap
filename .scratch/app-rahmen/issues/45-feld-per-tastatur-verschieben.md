---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/40-feld-an-der-kopfzeile-verschieben.md
  - .scratch/app-rahmen/issues/41-felder-per-tastatur-und-ansage.md
---

# 45: Feld per Tastatur verschieben

**What to build:** Ein Feld lässt sich auch ohne Maus verschieben, an dieselben Ziele wie beim Ziehen der Kopfzeile: an eine Seite eines anderen Feldes oder an den äußeren Rand.

**Type:** task

**Blocked by:** 40, 41, 58

**Status:** ready-for-agent

## Ausgangslage

Seit 40 verschiebt man ein Feld, indem man seine Kopfzeile auf eine Randzone oder einen äußeren Streifen zieht (`layout.move`, Ereignis `move` in `shell/main-view.ts`, Griff `composables/use-pane-handle.ts`). Das geht nur mit Maus oder Zeiger; 40 hält das unter Comments fest. 41 bringt Tastatur für Nachbarfeld, Teilen, Schließen und Vergrößern, aber kein Verschieben.

## Abnahmekriterien

- [x] Ein Feld lässt sich per Tastatur an jede Seite eines Nachbarfeldes und an den äußeren Rand verschieben; es bleibt dasselbe Feld, Terminals und Editoren werden nicht neu aufgebaut.
- [x] Die Aktion im Feldmenü ist per Tastatur erreichbar. Das Ziel kann ein anderes Feld oder der Workspace-Rand sein.
- [x] Ansage nach dem Verschieben.
- [x] Ein neuer Eintrag in Zurück/Vor wie beim Verschieben per Maus (44).
- [x] Unit-Tests und E2E; `npm run check` grün.

## Umsetzung mit den Workspace-Vorlagen

Entscheidung 9 des [Workspace-Plans](../specs/gespeicherte-anordnungen.md) legt den Einstieg „Feld verschieben …“ im Feldmenü fest. Der Dialog wählt Zielfeld oder Workspace-Rand und eine Kante. Er nutzt dieselbe Planung wie Ziehen; kein eigenes Richtungskürzel und kein Tausch belegter Plätze. Ansage, Fokus, bestehende Feld-ID und Verlauf bleiben Abnahmekriterien. Die Blocker 40 und 41 sind im Basisstand implementiert. Die Umsetzung folgt auf 58, damit feste Plätze und Kanten dieselben Regeln einhalten.
- 2026-12-11: d85a60e9; gebaut in Welle 3, Prüfung am Ende.

## Comments

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- d85a60e9 und 088b4121. Auch das Datei-Feld bietet im vorhandenen Menü Verschieben und gleichmäßiges Verteilen an. Von Hand bleiben Fokus und Positionsansage mit Screenreader und nativen Tastenkürzeln auf Windows und macOS.
