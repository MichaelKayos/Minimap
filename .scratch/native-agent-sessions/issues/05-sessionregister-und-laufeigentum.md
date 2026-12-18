---
stage: build
---

# 05: Native Sessions speichern und Läufe im Hauptprozess führen

**What to build:** Eine native Session pro Umgebung im Hauptprozess besitzen, lokal speichern und mit revidierten Snapshots und Ereignissen über den typisierten Vertrag bereitstellen. Für den ersten durchgehenden Pfad Textaufträge mit dem Codex-Port oder einem Fake ausführen.

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Der Hauptprozess erzeugt eine stabile UUID und speichert native Art, Umgebung, Konto-/Anbieterbezug, Thread-Referenz und Arbeitsordner. Versionierter Anzeigeverlauf, bestätigte Laufoptionen, Ergebnisse und kompakte Werkzeugzusammenfassungen lassen sich nach App-Neustart lesen. Fehlende, beschädigte und neuere Speicherformate werden unterscheidbar behandelt. Die Lösung folgt dem lokalen [App-Daten-Port](../../../src/main/ports/app-data.ts) oder begründet einen Port für größere Verlaufsdaten.
- [ ] Ein Start reserviert die Session vor dem ersten asynchronen Schritt. Zwei gleichzeitige Starts aus verschiedenen Fenstern führen im Fake zu genau einer Anbieter-Anfrage. Eine Wiederholung derselben Anforderungs-ID erzeugt keinen zweiten Auftrag. Hauptprozess und Anbieterzustand entscheiden über Freigaben und Laufende. Renderer und TanStack führen empfangene Tools nicht selbst aus.
- [ ] Der [IPC-Router](../../../src/main/ipc/router.ts) validiert Eingaben und prüft Fenster sowie Umgebung. Eine Anfrage aus einem fremden Fensterkontext kann weder Verlauf lesen noch einen Lauf steuern. Snapshot und Ereignisse verwenden laufende Sequenzen. Replay, Duplikat und Lücke haben Tests. Eine Lücke außerhalb des Puffers führt zu einem neuen Snapshot.
- [ ] Ein Fake und der angebundene Codex-Port können denselben minimalen Ablauf bedienen. Start, Textdelta und bestätigtes Ende erscheinen in derselben nativen Session. Ein Renderer-Wechsel oder das Schließen eines Gesprächsfeldes löst nur das Abonnement. Unterbrechen geht an die besitzende Laufzeit.
- [ ] Historische Einträge und Status sind als schreibgeschützte Quelle für die gemeinsame Übersicht zugänglich. Die bestehenden [Session-Listen](../../../src/main/sessions/sessions.ts) werden durch einen nicht erreichbaren nativen Provider nicht blockiert. Freigabedurchsetzung und Wiederanbindung nach Laufzeitverlust werden in 09 und 12 vervollständigt.

## Comments
- e4e0209e, cfc86c89, 0c690a31, c5901a86: gebaut in Welle 3, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
