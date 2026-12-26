# Watcher am Handy

Entwurf vom 26.12.2026 auf [Remote Control #372](https://github.com/MichaelKayos/Minimap/pull/372). Ein Watcher verbindet ein Ereignis im gewählten Projekt mit einem Agenten und einem Prompt. Jeder passende Treffer startet eine neue Session. Der Rechner hört zu, das Handy darf danach offline sein.

## Vom Ereignis zur Session

**A1 · Finden.** In Remote Control das Projekt wählen und unter Einstellungen neben „Agenten“ die „Watcher“ öffnen. Im leeren Zustand führt „Ereignis wählen“ direkt in den durchsuchbaren [Ereigniskatalog](../../../docs/ereignisse.md). Auch am einzelnen Eintrag steht „Watcher erstellen“. Nur Ereignisse mit eindeutiger Projektzuordnung und aktiver Quelle sind wählbar. Bei den übrigen steht der Grund.

**A2 · Einrichten.** Ein Beispiel für eine Spalte auf 360 px Breite, von oben nach unten, mit erreichbarer Hauptaktion über der Tastatur.

~~~text
‹ Ereignisse          Minimap
Neuer Watcher

Wenn
  Ticket erstellt           ›
  ticket.created
Agent
  Triage                    ›
Prompt
  Lies das neue Ticket und
  nenne offene Fragen.

Bei jedem neuen Ticket startet
Triage eine eigene Session.

[ Watcher aktivieren ]
  Pausiert speichern
~~~

Das Ereignis ist vorausgewählt. Nur freigegebene Agenten des Projekts anbieten. Ohne Agent oder bei leerem Prompt die fehlende Angabe am Feld nennen. Fehlt die Freigabe, zur Agentenverwaltung führen und den Entwurf erhalten. Aktivieren zeigt vor der Bestätigung Projekt, Auslöser, Agent, Rechte und Prompt. Das Anlegen selbst startet keine Session.

**A3 · Verwalten.** Die Liste zeigt Ereignis, Agent, Status als Wort und letzten Treffer. „Ticket erstellt · Triage · Aktiv“ öffnet die Details mit Prompt, „Bearbeiten“, „Pausieren“ bzw. „Fortsetzen“ und „Löschen“. Änderungen an einer aktiven Regel vor dem Speichern erneut bestätigen. Löschen erfordert Bestätigung. Pausieren und Löschen lassen begonnene Sessions unberührt. Keine Treffer nachholen.

**A4 · Nachvollziehen.** Ein neuer Treffer zeigt Uhrzeit und „Session öffnen“ im vorhandenen Chat oder „Nicht gestartet“ mit Grund. Bei entzogener Freigabe den Watcher sperren und den Weg zur erneuten Freigabe zeigen. Ein Fehler löscht keine Eingaben. Nach Verbindungsabbruch zuerst den gespeicherten Stand abfragen.

## API vor der Oberfläche

**A5 · Vertrag.** Zuerst gemeinsame Valibot-Schemas und Vertragstests nach dem [Agentenvertrag](../../../src/shared/remote/agents.ts) erstellen. Die folgenden Operationen sind Vorschläge. Der mobile Client nutzt nur diese Schnittstelle. Die Auswahl stammt aus [eventList](../../../src/shared/workflows/event-list.ts) und der vorhandenen Agentenliste.

| Lesen oder Auftrag | Eingabe neben project | Ergebnis |
| --- | --- | --- |
| catalog | – | Ereignisse mit event, summary und ggf. Sperrgrund |
| list | – | id, version, event, agent, status, lastRun je Watcher |
| get | id | Listeneintrag mit prompt |
| create | event, agent, prompt, enabled | gespeicherter Watcher |
| update | id, version, event, agent, prompt, enabled | neue Fassung |
| pause / resume | id, version | neue Fassung |
| delete | id, version | gelöschte ID |

Beispiel für einen Schreibauftrag nach Bestätigung, mit beispielhaften Kennungen.

~~~json
{
  "kind": "create",
  "request": "62b17b7a-6b65-46a9-9232-d535aef7be91",
  "project": "9b431a06-310e-4910-a76f-b05f15c80099",
  "event": "ticket.created",
  "agent": "triage",
  "prompt": "Lies das neue Ticket und nenne offene Fragen.",
  "enabled": true
}
~~~

Alle Schreibaufträge tragen eine request-UUID. Derselbe Auftrag liefert bei Wiederholung dasselbe Ergebnis. Bei abweichender Nutzlast unter gleicher UUID ablehnen. Eine alte version ergibt conflict und die Möglichkeit, neu zu laden. Weitere Gründe sind forbidden, unavailable, invalidEvent, invalidAgent, invalidPrompt und notFound. Statuswerte sind active, paused und blocked. lastRun fehlt bis zum ersten Treffer und enthält danach Zeitpunkt und entweder Session-ID oder Fehlergrund. Die Liste überträgt keine Prompts.

**A6 · Ausführen.** Regeln lokal pro Projekt speichern. Bei jedem Auftrag Gerätezugriff und Projekt prüfen. Beim Treffer im Hauptprozess erneut Freigabe, Projektvertrauen und Startrechte nach den [Regeln für den Sessionstart](../../../src/main/remote-control/session-start.ts) prüfen. Keine erweiterten Rechte durch einen Watcher. Nur bei offenem Projekt und bestehender Autorisierung ausführen. Ereignisdaten als getrennten, nicht vertrauenswürdigen Kontext übergeben, beim Beispiel nur den projektbezogenen Ticketpfad. Niemals einen bestehenden Chat fortsetzen.

Vor dem Start die Kombination aus Watcher-ID und Ereigniskennung reservieren. Doppelte Zustellung darf keinen zweiten Start auslösen. Nach unklarem Startausgang nicht blind wiederholen. Eigene Folgeereignisse und Zyklen über mehrere Watcher ausschließen. Quellen ohne belastbare Zuordnung und Schleifenschutz bis zur Klärung sperren.

## A7 · Vollständige Steuerung über die Minimap-CLI

Jede Watcher-Funktion ist über die vorhandene Minimap-CLI ohne Handy, Desktop-Dialog oder manuelle Dateiänderung nutzbar. Die CLI ist ein gleichwertiger Zugang zum selben Projekt, denselben Watchern und denselben Operationen wie Remote Control. Änderungen sind in beide Richtungen sichtbar. Der Rechner überwacht weiter, wenn der CLI-Aufruf beendet ist. Eine zweite Ausführungsinstanz darf dabei nicht entstehen.

Vorschlag für die Befehle im [Operationskatalog](../../../src/shared/agent-api/catalog.ts). Bestehende Operationen für Ereignisse, Agenten und Sessions können wiederverwendet werden. Die Namen sind Entwürfe.

| Nach `minimap watcher` | Funktion |
| --- | --- |
| `events`, `agents` | Ereignisse mit Beschreibung und Sperrgrund suchen, freigegebene Agenten und ihre Rechte ermitteln |
| `create` | Ereignis, Agent und Prompt festlegen, pausiert speichern oder ausdrücklich aktivieren |
| `list`, `get` | Übersicht, Status, aktuelle Fassung und Details samt Prompt lesen |
| `update` | Ereignis, Agent, Prompt und Aktivierung ändern |
| `pause`, `resume` | Ausführung aussetzen und nach erneuter Prüfung fortsetzen |
| `last-run` | Letzten Treffer mit Zeitpunkt, Session-ID oder Ablehnungsgrund abfragen, die zugehörige Session per CLI aufrufen |
| `delete` | Bestätigt löschen, ohne gestartete Sessions zu beenden |

Die [CLI-Konventionen](../../../src/shared/agent-api/cli-face.ts) gelten für alle Befehle. Projekt über `--folder` oder Arbeitsordner bestimmen. Hilfe über `--help`, lesbare Textausgabe und maschinenlesbare Antwort über `--json` anbieten. Fehler haben einen stabilen Grund und einen Exitcode ungleich null. Ein fehlender Dienst ergibt eine verständliche Meldung. Die CLI startet kein Fenster.

Jede Aktion muss auch in Skripten ohne interaktive Rückfrage funktionieren. Vor Aktivierung, Änderung eines aktiven Watchers oder Löschung die betroffene Konfiguration und Auswirkungen zur Prüfung ausgeben. Bestätigung über eine explizite Option an genau diesen Stand binden. Ohne erforderliche Bestätigung keine Änderung. Versionsprüfung und wiederholbare Aufträge aus A5 gelten auch für Skripte. Berechtigungen des aufrufenden CLI-Clients im Projekt prüfen. Die CLI darf weder Freigaben umgehen noch einen gekoppelten Mobilclient voraussetzen.

## Abnahme für die Umsetzung

- A1–A2 · Auf 360 px ein Ereignis suchen, einen Watcher pausiert speichern, neu laden und aktivieren. Vor dem ersten Treffer bleibt die Sessionliste unverändert.
- A3–A4 · Prompt ändern, Handy trennen, zwei verschiedene Tickets anlegen und wieder verbinden. Zwei neue Sessions nutzen den geänderten Prompt. Die letzte lässt sich öffnen. Pausiert, gelöscht oder in einem anderen Projekt entstehen keine Starts.
- A5 · Einen Bestätigungsauftrag zweimal senden. Es bleibt bei einem Watcher. Zwei Geräte bearbeiten dieselbe Fassung. Der zweite Schreibversuch meldet den Konflikt.
- A6 · Dasselbe Ereignis zweimal zustellen, dann ein Folgeereignis aus der gestarteten Session. Es bleibt bei einer Session. Nach Entzug der Freigabe zeigt der nächste Treffer den Grund und startet nichts.
- A7 · Ausschließlich im Terminal Ereignis und Agent suchen, pausiert anlegen, auflisten, lesen, ändern und aktivieren. Nach Ende des Aufrufs ein Ereignis auslösen und die neue Session über die CLI finden. Pausieren, Fortsetzen und Löschen prüfen. Den Ablauf mit `--json` ohne Dialoge wiederholen, einschließlich fehlender Rechte und veralteter Fassung.
- A7 · Einen am Handy angelegten Watcher mit der CLI pausieren und am Handy fortsetzen. Beide Zugänge zeigen dieselbe ID und denselben letzten Treffer. Ein Ereignis startet genau eine Session.

## Gates

Entwurf zur Abstimmung. Vor der Implementierung am Handy den Einstieg und die Bestätigung prüfen. Dann für die erste Ereignisquelle Herkunft und stabile Kennung nachweisen, die Gültigkeitsdauer der Gerätefreigabe festlegen und den Vertrag mit Tests absichern. Filter, Zeitpläne und mehrstufige Workflows bleiben außerhalb des ersten Schnitts.
