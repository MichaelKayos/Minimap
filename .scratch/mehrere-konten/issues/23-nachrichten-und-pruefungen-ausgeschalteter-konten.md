---
stage: verify
description: "Nachrichten, Team und geplante Prüfungen nennen das ausgeschaltete Konto und warten."
---
# 23: Nachrichten, Team und geplante Prüfungen bei ausgeschaltetem Konto

**What to build:** Nachrichten und Team nennen das ausgeschaltete Konto statt eines fehlenden Rechts; geplante Prüfungen warten und laufen danach einmal nach.

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D26 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [ ] Nachrichten und Team nennen den Grund. Eine wartende Nachricht geht erst nach „Erneut“ hinaus, auch die eines Agenten.
  - Prüfung: critical · Test · manual
- [x] Eine geplante Prüfung bleibt an, nennt den Grund und läuft einmal, sobald das Konto wieder an ist, egal wie viele Termine sie verpasst hat.
  - Prüfung: critical · Test, Komponententest · manual
- [x] Fehlende Rechte und eine falsche Anmeldung schalten die Prüfung weiter aus.
  - Prüfung: standard · Test · studio

## Comments

2026-12-24: Angelegt nach dem Grilling zu den Restpunkten (D23 bis D30).

2026-12-24: Gebaut in `mail-delivery.ts`, `mail-grants.ts`, `mail-queue.ts`, `native-team.ts` und `native-automations.ts`.

- Belege: `mail-account`, `native-automations`, `NativeAutomations`.

2026-12-24: Nach dem Review: Eine Nachricht hält auch hinter einem laufenden Auftrag des Empfängers an. Eine Prüfung bleibt auch dann fällig, wenn das Konto erst nach dem Anlegen ihres Chats ausgeht.

- Grenze: Das Aus- und Einschalten selbst stößt die Warteschlange nicht an. Ändert sich dazwischen in keiner Session etwas, geht die Nachricht ohne „Erneut“ hinaus, aber nie, solange das Konto aus ist.

2026-12-24: `CI grün` auf `739067126` (Linux, Windows und macOS). Das erste Kriterium bleibt wegen der Grenze oben offen; ob sie so genügt, entscheidet der Nutzer.
