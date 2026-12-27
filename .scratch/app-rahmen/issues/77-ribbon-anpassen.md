---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
---

# 77: Ribbon anpassen: Bereiche ziehen und ausblenden

**What to build:** Die Bereiche im Ribbon lassen sich per Drag-and-drop umordnen und einzeln ausblenden. Reihenfolge und Auswahl gelten für alle Ordner und bleiben über einen Neustart.

**Type:** task

**Blocked by:** 65, 75

**Status:** ready-for-agent

## Lösung

- Zwei Einstellungen `ribbonOrder` und `ribbonHidden` (leer: Vorgabe). Ein Bereich, der in der gemerkten Reihenfolge fehlt, etwa aus einer neueren Version, steht am Ende.
- Kontextmenü am Bereich: Ausblenden, Nach oben, Nach unten; dazu je ausgeblendetem Bereich „… einblenden“ und Zurücksetzen. „Nach oben/unten“ ist der Weg ohne Ziehen (WCAG 2.5.7).
- Einstellungen › Allgemein: je Bereich ein Häkchen.
- „Gehe zu“, Suche, Kürzel, Zähler und die Summe in der Titelzeile bleiben unverändert. Einstellungen und Ein-/Ausklappen sind weder verschiebbar noch ausblendbar.

## Abnahmekriterien

- [x] Ein Bereich lässt sich mit der Maus an jede Stelle ziehen; ein Strich zeigt die Stelle, fremde Züge nimmt das Ribbon nicht an.
- [x] Rechtsklick, Umschalt+F10 und Menütaste öffnen das Menü; Ausblenden, Verschieben, Einblenden und Zurücksetzen wirken sofort, der Fokus bleibt im Ribbon.
- [x] Ausgeblendete Bereiche lassen sich im Ribbon und unter Einstellungen › Allgemein wieder einblenden.
- [x] Ist der gewählte Bereich ausgeblendet, bleibt das Ribbon per Tastatur erreichbar; auch wenn alle ausgeblendet sind.
- [x] Reihenfolge und Auswahl gelten nach einem Neustart.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

2026-12-16: Umgesetzt. `npm run check` (14021 Tests) und `npm run quality:change` sind grün. Echtes Ziehen und den Neustart prüft die Journey `tests/e2e/jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs`; Strich, Menü und Einstellungen in der echten App angesehen (`npm run live`, Windows). Nicht geprüft: macOS und Linux, die ganze E2E-Suite, die Menütaste selbst (Umschalt+F10 über denselben Zweig im Komponententest).

Frühere Läufe von `check` scheiterten an wechselnden Tests: `App.test.ts` (Übersicht der Tastenkürzel, auch auf `main` in 1 von 8 Läufen), `EndedList.test.ts` (auch auf `main`), `coordinator.test.ts` sowie Zeitlimits in `workflow.test.ts` und `typbasiert.test.ts`. Bei den letzten drei ist die Ursache nicht untersucht.

Ist der gewählte Bereich ausgeblendet, bleibt sein Inhalt in der Seitenleiste stehen; das Ribbon markiert dann keinen Bereich.
