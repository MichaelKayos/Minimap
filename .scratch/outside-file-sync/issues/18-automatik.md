# 18: Automatisch aktualisieren und Konflikte zurückstellen

**What to build:** Im Modus Automatisch bestätigte Regeln ohne laufende Rückfragen anwenden.

**Type:** task

**Blocked by:** 17

**Status:** needs-triage

[Ausbaustufe 2.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [ ] Neue und extern geänderte Dateien werden übernommen. Lokale Änderungen, unbestätigte sensible Dateien und unklare Konflikte bleiben offen, unabhängige Dateien laufen weiter.
- [ ] Pausieren verhindert weitere Übernahmen. Gleichzeitige Ereignisse und manuelle Auslösung erzeugen keine doppelten Schreiber. Ohne Platz oder Sicherung wartet der Lauf.
- [ ] Übersicht und Verlauf zeigen Status, offene Entscheidungen und Ergebnisse. Automatische Erfolge bleiben ohne Benachrichtigung. Tests prüfen einen gemischten Lauf.

## Comments
