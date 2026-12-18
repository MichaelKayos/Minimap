---
stage: build
---

# 03: Vertrag und Zustandsmodell für native Agenten-Sessions

**What to build:** Einen typisierten Anbieter-Port, einen IPC-Vertrag und ein mit Fakes prüfbares Zustandsmodell für native Sessions aus den Spike-Befunden ableiten. Die bestehenden Verträge für Terminal-Sessions und den Agenten-Posteingang bleiben verfügbar.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Umfang

Die Zuständigkeiten und Grenzen stehen in [spec.md](../spec.md#vertrag-und-fähigkeiten) und der [Architektur](../../../docs/architecture.md). Vor einer Erweiterung die vorhandenen Typen in [agent-provider.ts](../../../src/shared/agent-provider.ts), den [Anbieter-Port](../../../src/main/ports/agent-provider.ts) und [Session-IPC](../../../src/shared/contract/sessions.ts) auf Wiederverwendung prüfen. Das Posteingangsformat mit Zustellentscheidungen wird nicht zur Voraussetzung für native Gesprächsnachrichten oder interaktive Freigaben.

## Abnahmekriterien

- [ ] Getrennte, schema-geprüfte Kennungen verbinden Minimap-Session, Anbieter und Konto, Anbieter-Thread, Lauf, Aktion und Anfrage. Native Session-IDs bleiben mit bestehenden UUID-Verweisen kompatibel. Ein bestehender Terminal-Eintrag ohne neue Art wird weiterhin wie zuvor gelesen.
- [ ] Über den Port lassen sich Fähigkeiten und Verbindungszustand abfragen sowie Gespräch, Start, Unterbrechen, Freigabeantwort, Fortsetzen und Schließen modellieren. Die aufgezeichneten Ereignisse aus 02 lassen sich ohne Anbieter-spezifische Typen im Renderer abbilden. Nicht bestätigte Fähigkeiten und unbekannte Nachrichten sind eigene überprüfbare Fälle. Zugangsdaten sind in keinem Renderer-Vertrag enthalten.
- [ ] Valibot-Schemas und Fixtures decken Eingaben, Snapshots, monotone Ereignisfolgen und typisierte Fehler ab. Ein Lauf trägt seinen bestätigten Modell-, Aufwands-, Rechte- und Ordnerstand. Entwurfsoptionen und Bezüge bleiben getrennt. Werkzeugereignisse können Aktion, Ziel, begrenzte Ausgabe, Exit-Code und die Herkunft eines Änderungsvorschlags oder beobachteten Effekts ausweisen. Fehlende Fakten bleiben unbekannt.
- [ ] Tabellengesteuerte Tests belegen `running`, `needs-you`, `free` und `ended` für normale Abschlüsse, offene Entscheidungen, Ablehnung, bestätigten Abbruch und Verbindungsverlust. Ein abgeschlossener Auftrag beendet die Session nicht. Ungeklärte Ausführung wird nicht als Erfolg dargestellt.
- [ ] Typ- und Vertragstests der bestehenden Terminal- und Posteingangswege laufen weiter. Der native Fake kann einen vollständigen Lauf mit Rückfrage und terminalem Ereignis deterministisch erzeugen.

## Comments

- Der anbieterneutrale Zustandskern mit geprüften Snapshots und Ereignissen ist begonnen. Offene Anfragen bleiben bis zur passenden Auflösung erhalten. Ein endgültiger Verbindungsverlust lässt das Ergebnis eines aktiven Laufs offen. Anbieter-Port, IPC-Anbindung und Fake folgen separat.
- 5626e915, a473b759, 7d554043, 7a5fdc35: gebaut in Welle 1, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
