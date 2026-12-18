# Felder einer Ticketdatei

Ein Ticket liegt standardmäßig unter `.scratch/<bereich>/issues/`. Die Nummer am Anfang des Dateinamens identifiziert es innerhalb des Features.

## Aufbau

| Eintrag | Bedeutung |
| --- | --- |
| Erste H1 | Nummer und Titel |
| What to build | Gewünschtes Ergebnis auf der Karte |
| Type | `task`, `bug`, `research`, `prototype`, `grilling` oder `review` |
| Blocked by | Abhängigkeiten wie `01, 02` oder `sessions/28`, falls vorhanden |
| Status | Stand der Triage oder Bearbeitung |
| Abnahmekriterien | Prüfschritte als Markdown-Checkliste |
| Comments | Verlauf und Rückfragen |

## Beispiel

```markdown
# 03: Tippfehler korrigieren

**What to build:** Die Begrüßung auf der Startseite korrigieren.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Auf der Startseite steht Willkommen mit zwei l.

## Comments
```

## Triage

| Wert in der Datei | Status im Menü |
| --- | --- |
| `needs-triage` | ungeklärt |
| `needs-info` | wartet auf Angaben |
| `ready-for-agent` | bereit für Agent |
| `ready-for-human` | für Menschen |
| `wontfix` | verworfen |

Weitere Statuswerte sind `claimed` für laufende Arbeit, `resolved` für geschlossene und `archived` für archivierte Tickets.

[Zum ersten Ticket](first.md)
