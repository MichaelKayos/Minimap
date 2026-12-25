---
stage: verify
---

# 09: Leseansicht auf dem Handy

**What to build:** Eine Session, in die das Handy nicht schreiben kann, zeigt ihren vollen Verlauf, die offene Frage und unten den Grund.

**Type:** task

**Blocked by:** 05, 06, 08

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 2

**Anforderungen:** A4

## Hinweise zum Bau

- Entwurf: `prototype/ausbau/SessionAnsicht.vue`.
- Heute liefert `remote-terminal.ts` nur `recentMessages`, und zwar auch dann, wenn `current()` nein sagt. Verlauf über `historyInEnvironment` (`src/main/sessions/session-history.ts`), mit eigener Grenze.

## Abnahmekriterien

- [x] Der Verlauf enthält Nachrichten mit Markdown und aufklappbare Werkzeuge, nicht nur die letzten Nachrichten.
  - Prüfung: standard · Test der Route und Bild bei 390 px · studio
  - Beleg: test · tests/unit/main/remote-control/reading.test.ts („liefert Nachrichten, Werkzeuge, die offene Frage, Ort und Grund“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/views/SessionHistory.test.ts („zeigt Nachrichten mit Markdown und klappt Werkzeuge auf“) · 19248692c
  - Beleg: manuell · Bild bei 390 px durchgesehen · 19248692c
- [x] Es gibt kein gesperrtes Eingabefeld; unten stehen „Nur lesen“ und der Ort.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/PhoneApp.test.ts („liest ein fremdes Terminal nur“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/views/SessionHistory.test.ts („zeigt die offene Frage mit ihren Antworten am Ende, ohne Knöpfe, und unten nur den Ort“) · 19248692c
- [x] Ein sehr langer Verlauf bleibt in fester Größe; Älteres lässt sich nachladen.
  - Prüfung: standard · Test mit großem Transkript · manual
  - Beleg: test · tests/unit/main/remote-control/reading.test.ts („schickt von einem sehr langen Verlauf nur das Ende, Älteres auf Nachfrage“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/views/SessionHistory.test.ts („lädt Älteres davor, ohne dass die Leseposition springt“) · 19248692c
- [x] Nach Entzug des Zugangs liefert die Route keinen Verlauf mehr.
  - Prüfung: critical · Test der Route · manual
  - Beleg: test · tests/unit/main/remote-control/reading.test.ts („verweigert den Verlauf nach dem Entzug des Zugangs, auch mitten im Lesen“) · 19248692c
  - Beleg: test · tests/unit/main/adapters/remote-control/starts.test.ts („beendet den offenen Strom sofort, wenn ein Recht wechselt oder das Gerät entfernt wird“) · 19248692c

## Comments

- Gebaut in Welle 4 (6c1846cb2, 28bf14ed2, d974fc78c, d61453f8f), Prüfung am Ende. Grenze: Native Chats geschlossener Projekte zeigen Nachrichten und Wartegrund, keine Werkzeuge.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Nicht geprüft: echtes Handy, WebKit.
