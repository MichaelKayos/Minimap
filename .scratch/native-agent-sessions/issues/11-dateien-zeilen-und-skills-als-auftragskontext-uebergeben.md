---
stage: build
---

# 11: Dateien, Zeilen und Skills als Auftragskontext übergeben

**What to build:** Datei- und Skill-Auswahl sowie Drag-and-drop im Composer mit strukturierter Übergabe beim Senden ergänzen. Der Hauptprozess prüft den Arbeitsbereich, den Anhang und die Fähigkeiten des Providers vor jeder Übergabe.

**Type:** task

**Blocked by:** 06, 10

**Status:** ready-for-agent

Der [Explorer-Vertrag](../../../src/shared/contract/explorer.ts) und der vorhandene [Drag-Store](../../../src/renderer/src/stores/drag.ts) bleiben Bezugspunkte für Dateikontext. [Clickdummy „Skills und Dateien“](../prototype/agent-sessions/clickdummy.html#demo=code-skills) zeigt die Eingabe. Zeilenbezüge und ihre Fassungsprüfung kommen aus Ticket 10.

## Abnahmekriterien

- [ ] `@` bietet Workspace-Dateien oberhalb des Composers an und filtert nach Name oder Pfad. `/` am Beginn des Entwurfs filtert Skills aus dem bestätigten Katalog der verbundenen Laufzeit. Pfeiltasten, Enter, Maus und Escape funktionieren bei leerer, einzelner und mehrteiliger Liste. Die Auswahl ersetzt nur die Eingabe für den Bezug. Escape behält den Entwurf.
- [ ] **+**, **Skills**, der Reiter **Dateien** und Drag-and-drop aus dem Dateibaum fügen eindeutig beschriftete Bezüge hinzu. Doppelte Auswahl ergibt einen Bezug, und jeder Bezug lässt sich einzeln entfernen. Ein Drop außerhalb des aktiven Composers fügt keinen Chat-Bezug hinzu. Die vorhandenen Dateivorschau- und Terminal-Drop-Wege bleiben bedienbar.
- [ ] Externe Anhänge aus dem System-Dateimanager sind im Entwurf von Workspace-Referenzen unterscheidbar. Nicht unterstützte Typen, Größen oder Anbieterfähigkeiten ergeben einen verständlichen Hinweis. Der ausgewählte Anhang oder Skill gilt für den angekündigten Auftrag.
- [ ] Für Auswahl, Filter, Vorschau oder Drop erfasst ein Transport-Fake keine Anbieteranfrage mit Anhangsinhalten oder Skill-Aktivierung. Erst das ausdrückliche **Senden** übergibt die ausgewählten, geprüften Referenzen oder Inhalte als strukturierten Kontext an den Adapter. Der Renderer übergibt dafür keine ungeprüften rohen Systempfade.
- [ ] Vor der Übergabe prüft der Hauptprozess Zugriff, Identität, Arbeitsordner, Pfadgrenzen, Dateifassung soweit erforderlich, Größen und unterstützte Eingaben. Ein veralteter Zeilenbezug, eine fehlende Datei und eine Referenz außerhalb des Scopes werden jeweils sichtbar behandelt. Der verworfene Kontext erweitert keine Arbeitsordner- oder Laufzeitrechte.
- [ ] Ein ausgewählter Skill erweitert weder das effektive Berechtigungsprofil noch beantwortet er eine offene Aktionsfreigabe. Ein Test mit zwei Sessions zeigt, dass Entwurf und Bezüge bei Sessionwechsel getrennt bleiben. Ein Test mit fehlgeschlagenem Senden zeigt, dass editierbare Eingabe und Bezüge erneut verfügbar sind.

## Comments
- 49b59c0d, c06dc524, bd7639eb, 7c581d8e, b24fb32b: gebaut in Welle 6, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
- 2026-12-25, aus der Freigabeprüfung des App-Rahmens, zum zweiten Kriterium: Das Ziehen aus dem Dateibaum in den Composer wirkt, hat aber drei Mängel mit eigenen Tickets: [113](113-bug-ordner-auf-den-composer.md) (falsche Meldung beim Ordner), [114](114-bug-composer-ohne-zielmarke.md) (keine Zielmarke) und [115](115-randzonen-ueber-dem-aktiven-chat.md) (Randzonen über dem aktiven Chat verdeckt, Frage an den Nutzer).
