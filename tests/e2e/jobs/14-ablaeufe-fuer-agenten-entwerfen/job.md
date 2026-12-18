# Job 14: Abläufe für Agenten entwerfen

> Wenn Agenten eine Arbeit immer gleich erledigen sollen, will ich den Ablauf einmal entwerfen, durchspielen und freigeben, damit jeder Lauf ihm folgt.

`describe` je Use Case: `Abläufe für Agenten entwerfen › <Use Case>`. Bestand und Herkunft der Fälle: testing/57, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne `.minimap/workflows/`.

`ausgangslage.mjs` löscht `.minimap/workflows/` vor und nach jeder Journey, mit allem, was sie dort von außen oder über die App angelegt hat (Entwurf, veröffentlichte Fassung), und stellt die Seitenleiste wieder auf „Dateien“. `placeApproval()` legt den Ablauf „E2E Review“ aus `fixtures/workflows/human-approval.bpmn` von außen an: Start, die Aufgabe „Review“ für einen Menschen mit Abschluss „Bestätigung“, Ende.

Was im Profil der App bleibt: das Journal der Läufe (`workflow-runs.json`). Ein abgeschlossener Lauf stört keine andere Journey.

## 1. Ablauf entwerfen und durchspielen

Datei: `ablauf-entwerfen-und-durchspielen.e2e.mjs`

- **Auslöser:** „Neuer Workflow“ auf der Seite Workflows, Elemente aus der Palette anfügen, „Speichern“, dann „Simulieren“ mit „Schritt“ und „Überarbeiten“.
- **Ergebnis:** Der Ablauf liegt als BPMN unter `.minimap/workflows/`; die Simulation spielt ihn mit Testdaten durch und schreibt nichts in die Datei.
- **Grenzen:** Dialog und Zeichenfläche im Fenster, IPC, Dateisystem.

### Journey: Der neue Ablauf liegt als BPMN im Projekt, und die Simulation lässt die Datei unverändert

1. Umgebung Nordlicht öffnen, Workflows im Ribbon, „Neuer Workflow“ → Dialog „Neuer Workflow“.
2. Name „E2E-Revision“, „Entwurf anlegen“ → Überschrift „E2E-Revision“.
3. „Start“ aus der Palette → „Element anfügen“ im Inspektor.
4. Prompt anfügen, Abschluss „Bestätigung“ → Sequenzfluss Start → Prompt, Haken gesetzt.
5. Aufgabe für einen Menschen anfügen, Abschluss „Bestätigung“ → Sequenzfluss Prompt → Mensch, Haken gesetzt.
6. Ende anfügen → Sequenzfluss Mensch → Ende.
7. „Speichern“ → „Speichern“ gesperrt, „Veröffentlichen“ frei.
8. `.minimap/workflows/E2E-Revision.bpmn` → Start, Prompt und `userTask` mit Abschluss `confirmation`, Ende, drei Sequenzflüsse.
9. „Simulieren“ → „Prompt · Läuft“ unter den aktiven Aufgaben.
10. „Schritt“ → „Mensch · Läuft“.
11. „Überarbeiten · Prompt“ → „Revision 1“, wieder „Prompt · Läuft“.
12. „Entwurf“ → die Datei ist Zeichen für Zeichen unverändert.

## 2. Ablauf freigeben und ausführen

Datei: `ablauf-freigeben-und-ausfuehren.e2e.mjs`

- **Auslöser:** Ein Ablauf liegt in `.minimap/workflows/`; „Veröffentlichen“, „Lauf starten“ mit Freigabe der Rechte, im Laufmonitor die Entscheidung des Menschen abgeben.
- **Ergebnis:** Die veröffentlichte Fassung liegt unveränderlich neben dem Entwurf; der Lauf folgt ihr, wartet auf die Bestätigung und schließt danach ab, mit Laufbericht und Eintrag im Journal.
- **Grenzen:** Dateisystem (Ablauf von außen, veröffentlichte Fassung), IPC, Ablaufsteuerung im Hauptprozess, Journal der Läufe im Profil.

### Journey: Die veröffentlichte Fassung liegt im Projekt, und der Lauf schließt nach der Bestätigung im Monitor ab

1. „E2E Review“ von außen anlegen, Umgebung Nordlicht öffnen, Workflows im Ribbon → Karte „E2E Review“ als Entwurf.
2. Entwurf öffnen → Überschrift „E2E Review“.
3. „Veröffentlichen“ → Dialog mit Zielfassung „v1“.
4. Im Dialog „Veröffentlichen“ → „Lauf starten“, der Dialog ist zu.
5. `.minimap/workflows/` → genau eine `*.published.bpmn` mit `E2E_Human_Approval`.
6. „Lauf starten“ → „Freigeben und starten“ gesperrt.
7. Recht „Mensch · …“ ankreuzen, „Freigeben und starten“ → Laufmonitor „Wartet“.
8. „Bestätigen“ wählen, Nachweis eintragen → „Entscheidung abgeben“ frei.
9. „Entscheidung abgeben“ → „Abgeschlossen“.
10. → Laufbericht als JSON und Markdown zum Herunterladen.
11. `workflow-runs.json` im Profil → der Lauf von `E2E_Human_Approval` mit dem Nachweis.
