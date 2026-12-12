---
stage: build
---

# 04: Codex-Abo-Anmeldung und App-Server-Adapter

**What to build:** Den im Spike nachgewiesenen ChatGPT-Abo-Zugang und einen wiederverwendbaren Codex-App-Server-Adapter für den Hauptprozess umsetzen. Native Aufträge nutzen nur den für Minimap bestätigten Abo-Pfad.

**Type:** task

**Blocked by:** 01, 03

**Status:** ready-for-agent

## Umfang

An Anbieterprüfung und Adaptervertrag aus 01 bis 03 anschließen. Prozess- und Anmeldeintegration liegen hinter Ports im Hauptprozess. Der Zusammenbau über [compose.ts](../../../src/main/app/compose.ts) folgt den [Schichtregeln](../../../docs/architecture.md). Die sichtbare Anbindung im Session-Rahmen gehört zu 07, die Durchsetzung interaktiver Rechte zu 09.

## Abnahmekriterien

- [ ] Ein unterstützter lokaler App Server wird über den dokumentierten Transport gestartet und initialisiert. Version, Modellkatalog, Aufwandsstufen und bestätigte Protokollfähigkeiten passieren den Adapter. Fehlende Installation, inkompatible Version, fehlende Anmeldung, fehlende Berechtigung und ausgeschöpftes Kontingent liefern unterscheidbare Zustände.
- [ ] Der nach 01 zulässige Anbieter-Anmeldefluss kann aus Minimap angestoßen und abgebrochen werden. Konto und Abo-Berechtigung werden vor dem ersten Auftrag geprüft. Abgelaufene, widerrufene oder fehlende Abo-Zugänge werden mit nächstem möglichen Schritt angezeigt. Ein Test mit gesetztem API-Key belegt, dass fehlende Abo-Berechtigung keinen API-Lauf auslöst.
- [ ] Falls der gewählte Weg Minimap Credentials übergibt, gehören Speicherung und Erneuerung ausschließlich zum geprüften lokalen Hauptprozess-Zugriff. Provider-eigene Anmeldedaten bleiben beim offiziellen Prozess. Credential-Rotation aktualisiert denselben bestätigten Account, beendet alte Grants gemäß dem bestätigten Weg und sendet einen unklaren Auftrag nicht erneut. IPC, persistierter Gesprächsverlauf und bereinigte Protokolle enthalten keine Tokens oder kompletten Anmeldeantworten.
- [ ] Protokoll-Fixtures decken Start, Textstream, Fehler, Unterbrechen, Erneuerung und Fortsetzen desselben Anbieter-Threads ab. Späte Meldungen eines alten Prozesses verändern den neuen Lauf nicht. Ein Fehler oder geschlossener Stream erzeugt ohne bestätigtes Ende kein Erfolgsergebnis.
- [ ] Ein dokumentierter Smoke-Lauf mit dem bewilligten Konto zeigt auf der zuerst qualifizierten Plattform einen echten Abo-Textlauf und das Fortsetzen desselben Threads. Laufzeitversion, Plattform, eindeutige Abo-Evidenz und Abweichungen sind ohne Zugangsdaten festgehalten. Für eine ungeklärte Kombination bleibt der Adapter deaktiviert.

## Comments
- c7af153e, 0768ac81, 28f0e289, 2fc8e57b: gebaut in Welle 2, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
