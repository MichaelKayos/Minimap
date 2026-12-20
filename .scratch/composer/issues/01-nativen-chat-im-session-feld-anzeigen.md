---
stage: build
---

# 01: Nativen Chat im Session-Feld anzeigen

**Früher:** `native-agent-sessions/06`

**What to build:** Vue-Chat und Composer für eine Agenten-Session im vorhandenen Session-Feld anzeigen. Validierte Minimap-Ereignisse über eine IPC-Connection in den TanStack-AI-Vue-Client übertragen.

**Type:** task

**Blocked by:** native-agent-sessions/03, native-agent-sessions/05

**Status:** ready-for-agent

Der Renderer verwendet den Session- und Laufvertrag aus [Spezifikation](../../native-agent-sessions/spec.md) und [Architektur](../../../docs/architecture.md). Der Stream-Adapter übersetzt die Darstellungsereignisse. Berechtigungen, Laufzustand und Ergebnis kommen vom Hauptprozess. Den Einstieg in [LayoutPane.vue](../../../src/renderer/src/components/frame/LayoutPane.vue) verwenden. [Clickdummy](../../native-agent-sessions/prototype/agent-sessions/clickdummy.html#scene=chat) und [langer Verlauf](../../native-agent-sessions/prototype/agent-sessions/clickdummy.html#scene=long) liefern die Interaktionsreferenz.

## Abnahmekriterien

- [ ] Eine native Session zeigt im vorhandenen Workspace-Feld einen sichtbaren Verlauf, einen Composer am unteren Rand und kompaktes, aufklappbares Tool-Geschehen. Ein erweiterter oder schmaler Split behält Zugriff auf den Composer und die Statusmeldung.
- [ ] Eine Nachricht lässt sich mit Enter senden, Umschalt+Enter schreibt eine neue Zeile und eine aktive IME-Komposition sendet bei Enter nichts. Während eines aktiven Auftrags kann man weiterschreiben. **Senden** bleibt gesperrt, bis der Hauptprozess den nächsten Auftrag zulässt.
- [ ] **Unterbrechen** schickt eine Anfrage für genau den angezeigten Lauf. Ein laufender oder wartender Auftrag wechselt erst nach dem bestätigten Laufereignis zurück zu *frei* oder *beendet*. Ein geschlossener Stream ohne Abschlussereignis erscheint als Verbindungsfehler bzw. unbekannter Ausgang.
- [ ] Ein Fixture mit Textteilen, Tool-Ereignis, Wiederanbindung ab Sequenz, Duplikat und Abschluss erscheint genau einmal in der richtigen Reihenfolge. Das Schließen des Feldes löst das Abonnement. Beim Wiederöffnen erscheint der letzte bestätigte Verlauf mit fortlaufenden Ereignissen aus dem aktiven Auftrag.
- [ ] Beim Lesen oberhalb des Endes springen neue Ereignisse weder zur letzten Nachricht noch ändern sie den Fokus. **Zur neuesten Nachricht** führt bewusst zurück. Der Entwurf bleibt beim Wechsel zu einer anderen Session erhalten. Kopieren und ein entfernbarer Antwortbezug funktionieren per Maus und Tastatur.
- [ ] Status und Abschluss werden als Wörter angezeigt und für Bedienhilfen begrenzt angekündigt. Anbietertexte werden als unvertrauenswürdige Inhalte behandelt. Ein Tastaturdurchlauf prüft Fokus, Springen, Kopieren und Senden in deutscher und englischer UI.

## Comments
- 39a88555, 4d6c0c9a: gebaut in Welle 4, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](../../native-agent-sessions/issues/13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
