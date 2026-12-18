---
stage: build
---

# 07: Session-Art in Start und Workspace integrieren

**What to build:** Agenten- und Terminal-Sessions im selben Raster und Work-Reiter öffnen. Eine persönliche Einstellung bietet beim Start die gewünschte Session-Art an und der Startdialog führt bei Bedarf zur Anbieteranmeldung.

**Type:** task

**Blocked by:** 05, composer/01

**Status:** ready-for-agent

Den vorhandenen [Startdialog](../../../src/renderer/src/components/dialogs/NewSessionDialog.vue), die [Workspace-Ansicht](../../../src/renderer/src/components/frame/LayoutPane.vue), den [Session-Store](../../../src/renderer/src/stores/sessions.ts) und den [Einstellungsvertrag](../../../src/shared/contract/settings.ts) erweitern. Der Startdialog und die Einstellung folgen der [Clickdummy-Referenz](../prototype/agent-sessions/README.md).

## Abnahmekriterien

- [ ] **Bevorzugte Session-Art** ist eine lokale Einstellung für alle Fenster und Ordner. Bestehende Profile und ein fehlender oder ungültiger Wert verwenden Terminal-Session als Vorgabe. Ein Test prüft die Speicherung nach Neustart und die Synchronisierung in einem zweiten Fenster.
- [ ] **Neue Session** zeigt Name und erste Nachricht vor **Optionen** und setzt dort die bevorzugte Session-Art voraus. Eine ausdrücklich gewählte Art gilt für den einzelnen Start. Bei nativer Session sind Anbieter, Anmeldestatus und Ausführungsort verständlich. Bei Rückkehr von der Anmeldung bleiben Name, Nachricht und Auswahl erhalten.
- [ ] Bei fehlender Verbindung zeigt der Dialog die wirksame Abhilfe und lässt die andere Session-Art ausdrücklich wählen. Start und Fortsetzen einer nativen Session hängen von der jeweiligen nativen Laufzeit ab. Der Ausfall der Terminal-Erkennung hindert die vorhandene native Session weder am Anzeigen noch am Öffnen.
- [ ] Raster, Work-Reiter, Statuszählung und vorhandene Session-Navigation zeigen beide Arten in einer Übersicht. Öffnen und Fortsetzen verzweigen anhand der gespeicherten Art. Alte Einträge ohne Art öffnen als Terminal-Sessions. **Neues Terminal** öffnet weiterhin eine eigenständige Shell.
- [ ] Ein Lauf der UI-Prüfung öffnet je eine native und eine Terminal-Session neben- oder nacheinander, wechselt die Anordnung und stellt sie aus der lokalen Speicherung wieder her. Titel, Session-Art und Statuswort bleiben erkennbar. Bestehendes Anhängen, Übernehmen und Bedienen im Terminal sind als Regression geprüft.

## Comments
- 841b1027, b571cff8, fcd77a8f, c302b80c, 790354f8, 43e1d93a, f8eb99cb: gebaut in Welle 5, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
