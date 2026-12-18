# Felder einer Ticketdatei

Ein Ticket ist eine Markdown-Datei im Ordner `.scratch/<bereich>/issues/`.

## Aufbau

| Eintrag | Bedeutung |
| --- | --- |
| Erste H1 | Nummer und Titel |
| What to build | Gewünschtes Ergebnis |
| Status | Stand der Triage |
| Acceptance criteria | Prüfkriterien |
| Comments | Verlauf und Rückfragen |

## Beispiel

```markdown
# 03: Tippfehler korrigieren

**What to build:** Begrüßung berichtigen.

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Die Begrüßung lautet „Willkommen“.

## Comments
```

## Triage

`needs-info` kennzeichnet fehlende Informationen. `ready-for-agent` bedeutet, dass ein Agent die Aufgabe übernehmen kann.

[Zum ersten Ticket](first.de.md)
