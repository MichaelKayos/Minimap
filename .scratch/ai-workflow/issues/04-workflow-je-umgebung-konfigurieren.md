# 04: Workflow je Umgebung konfigurieren

**What to build:** Die Feature-Übersicht öffnet **Workflow konfigurieren**. Darin lassen sich Basisordner, Spalten, Status-Zuordnung und Session-Vorlage festlegen. Siehe [Spezifikation](../spec.md).

**Blocked by:** 02, 03

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Der relative Basisordner unter der Umgebung sowie die Workflow-Einstellungen werden gespeichert und beim Wiederöffnen geladen. Beim Wechsel der Umgebung gelten deren Einstellungen.
- [ ] Spalten lassen sich hinzufügen, umbenennen und verschieben. Stabile IDs halten die Kartenzuordnung. Erforderliche Zuordnungen bleiben gültig, wenn eine Spalte entfallen soll.
- [ ] Alte Tracker-Status lassen sich Spalten zuordnen. Auffangspalte, Zielspalte beim Session-Start und Prompt-Vorlage sind editierbar.
- [ ] Der Ticket-Ordner ist in der Konfiguration zu finden. Ungültige Pfade zeigen einen Grund, und ein zulässiger Pfadwechsel liest den neuen Ordner ein.

## Comments
