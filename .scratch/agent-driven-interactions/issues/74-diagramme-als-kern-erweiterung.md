---
stage: verify
---

# 74: Diagramme als Kern-Erweiterung

**What to build:** Eine Diagrammdatei öffnet sich in Minimap als Story in Bildern; die Erweiterung lässt sich abschalten.

**Type:** task

**Status:** claimed

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md)

## Abnahmekriterien

- [x] Eine Datei auf `.diagrams.json` zeigt im Feld ihre Schritte mit Bild, Verbindungen und Belegen; „Quelltext“ zeigt die Datei.
  - Beleg: befehl · `npm run live`: Schritte 1, 2, 4 und 6 mit C4, Ablauf und Mermaid angesehen, breites und schmales Feld · 7781cb225
  - Beleg: test · tests/unit/renderer/src/components/diagrams/DiagramStoryView.test.ts in der CI bestanden · 7781cb225
- [x] Ein Beleg öffnet seine Datei an der Zeile.
  - Beleg: befehl · `npm run live`: Beleg öffnet `src/main/index.ts` · a66532958
  - Beleg: test · DiagramStoryView.test.ts („öffnet einen Beleg an seiner Zeile“) in der CI bestanden · 7781cb225
- [x] Eine ungültige oder gekürzte Datei zeigt den Quelltext mit einem Hinweis.
  - Beleg: befehl · `npm run live`: defekte Datei zeigt Hinweis und Quelltext · 7781cb225
  - Beleg: test · DiagramStoryView.test.ts in der CI bestanden · 7781cb225
- [x] Abgeschaltet zeigt das Feld den Text; Kommandos und Skill laufen weiter.
  - Beleg: befehl · `npm run live`: Erweiterung abgeschaltet, Feld zeigt den Text; die Kommandos laufen ohne App · 7781cb225
- [x] `npm run probe:remove -- diagrams` ist grün.
  - Beleg: test · CI-Job „Probe Entfernen (diagrams)“ bestanden · 7781cb225
- [x] Container-, Komponenten- und Deployment-Sichten bleiben auf 800 Pixel lesbar, ohne Linie durch einen fremden Kasten.
  - Beleg: test · tests/unit/shared/diagrams/tier-scene.test.ts (Beispielmodell und 150 gewürfelte Modelle) in der CI bestanden · 7781cb225

## Comments

- 2026-12-23: `CI grün` auf 7781cb225 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51431547614)). Er deckt Linux ab; macOS, Windows und das Paket liefen noch nicht.
- 2026-12-23: Eine gekürzte Datei prüft nur der Unit-Test, nicht die laufende App.
- 2026-12-23: E2E-Journey „Ein Diagramm als Story lesen“ (Job 04, Use Case 9) ergänzt; lokal unter Windows grün. Ohne den Sprung zur Zeile scheitert sie am Schritt „Einen Beleg anklicken“ (Zeile 81 statt 40).
- 2026-12-23: Im selben Job scheiterte lokal „README und Code stehen in der Vorschau …“ (`datei-ansehen.e2e.mjs:109`, `Expected: "export const views = …"`, `Received: ""`), auch ohne die neue Journey. Die Zwischenablage von Windows war gesperrt, auch für PowerShell; in der CI auf 7781cb225 ist der Fall grün.
- 2026-12-23: Nach dem Merge von `main` `CI grün` auf 873dc57f6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51446582823), Linux, ganze E2E-Suite der ersten Stufe). Darin auch die Journey „Ein Diagramm als Story lesen“. Lokal: `quality:change` ohne neuen Befund. `check:fast` 31548 bestanden, 5 am Zeitlimit gescheitert; dazu `sdk-listing.test.ts` im Doku-Lauf; alle außer einem allein grün, `plugin-area.test.ts` scheitert unter Last auch auf `main`. E2E-Kern: 32 von 34 bestanden; `ordner-oeffnen` (`spawn claude ENOENT`) allein grün, `datei-ansehen` scheitert an der gesperrten Zwischenablage von Windows. Von Hand prüfen: die Ansicht unter macOS.
