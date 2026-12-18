# 34: Terminal-Link an die richtige Entscheidung binden

**What to build:** Löse interne Terminal-Verweise ausschließlich im zuständigen Sessionfenster auf. Verwende den vorhandenen Linkhandler und Testausgaben für OSC 8 und sichtbaren Text.

**Type:** task

**Blocked by:** 07

**Status:** needs-triage

Plan: [Q7, E5, Q81](../specs/entscheidungen.md) · [Auftrag 34](../specs/uebergabe.md#auftrag-34) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Zwei Links im selben Terminal öffnen bei Klick jeweils ihren eigenen Block. Der Wechsel über den Sessionkopf und zurück erhält den Entwurf.
- [ ] Unbekanntes Ziel und fremde Session öffnen weder Dateien noch Browser. Web- und Dateilinks bestehen die bisherigen Tests.
- [ ] Ohne anklickbare Ausgabe bleibt der Einstieg im Sessionkopf. Der abgeschlossene Link zeigt die Antwort und löst keine weitere Zustellung aus.

## Comments
