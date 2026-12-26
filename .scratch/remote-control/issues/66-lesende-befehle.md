---
stage: verify
---

# 66: Lesende Befehle ohne Rückfrage

**What to build:** Befehle, die nur lesen, laufen in nativen Chats ohne Rückfrage.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 12, 75

**Anforderungen:** A1

## Anlass

Vom Nutzer am 26.12.2026 zugesagt. „Für diese Session erlauben“ gilt nur für denselben Text, und der Agent schreibt fast jeden Befehl neu.

## Abnahmekriterien

- [x] Befehle einer festen Liste (etwa `git status`, `git log`, `ls`) laufen ohne Rückfrage und stehen weiter im Verlauf.
  - Prüfung: standard · Unit-Test · manual
- [x] Was sich nicht sicher zerlegen lässt, wird gefragt: Verkettung, Umleitung, eingesetzte Befehle, Variablen, unbekannte Schalter und Schalter, die schreiben oder ein Programm starten.
  - Prüfung: critical · Unit-Test mit Gegenbeispielen · manual
- [x] Lesen außerhalb des Arbeitsordners wird gefragt.
  - Prüfung: critical · Unit-Test · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Angenommenes Restrisiko: `git status` und `git log` können ein Programm starten, das in den Einstellungen von Git selbst steht (`core.fsmonitor`, `gpg.program`). Aus einem Klon kommen die nicht, und um sie zu ändern, muss ein Agent fragen.
