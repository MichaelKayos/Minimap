---
resolved_from: ready-for-agent
stage: verify
---

# 10: Zustellung in der Oberfläche

**What to build:** Zustellwörter unter Nachrichten, laufende Antwort, Zustelldetails mit Ausführen, Erneut ausführen, Stoppen und Abbrechen, Einstellungen der Inbox und der Beenden-Dialog.

**Type:** task

**Blocked by:** 06, 08

**Status:** resolved

Plan: [spec.md](../spec.md), §5.3, §7, Q12, Q13, Q19, Q27, MI-08, MI-10, MI-14. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [x] Unter jeder Nachricht an Agenten steht je Empfänger ein Zustellwort (Q13); Klick öffnet die Zustelldetails (UI09) mit Zustand, Versuch, Zeit, Grund und den passenden Aktionen.
- [x] Eine laufende Antwort steht als *in Arbeit* mit wachsendem Text; Neuzeichnen verliert keine Klicks.
- [x] Die Kette zeigt *angehalten* mit erreichter Grenze; Details zeigen Teilnehmer, Modus, Referenzen, Offenes und Grenzen.
- [x] Einstellungen (UI10): „Alle Inbox-Turns anhalten“, die fünf Grenzen, Provider mit Anmeldezustand; Änderungen gelten mit „Übernehmen“; nur beschriftete Schalter (Q27).
- [x] Der Beenden-Dialog nennt laufende Inbox-Turns (Q12).
- [x] Liste unterscheidet ungelesen, braucht dich, in Arbeit und Fehler (MI-14).
- [x] Komponententests; e2e mit Ersatz-Runtime: senden, Antwort, Fehler, Erneut ausführen, Stoppen.

## Comments

- Zustellwörter je Empfänger, Dialog und Aktionen, laufende Antwort, Kettenzähler, Inbox-Einstellungen und Zahl aktiver Inbox-Turns im Beenden-Dialog gebaut. Der Providerstatus wird beim Öffnen der Einstellungen neu gelesen.
- Die gezielten Komponenten- und Beenden-Tests bestanden mit 49 Fällen. Ein Zeilenumbruch im ersten E2E-Entwurf verhinderte zunächst das Formatieren und wurde korrigiert.
- Fake-E2E für Antwort, Fehler, Wiederholen und Stoppen aufgenommen. Ausführung und visueller Abgleich folgen in der integrierten Abnahme.

- `npm run check:fast`: Typprüfung und oxlint bestanden, Testlauf mit Exit 1. Die unveränderte Worktree-Suite meldet im Einzellauf dreimal `FontFace is not defined` (12/12 Assertions bestanden). Gezieltes ESLint für die geänderten Dateien bestanden.

- Fake-E2E für Antwort, Fehler, Wiederholen und Stoppen und die Komponenten- und Quit-Tests bestanden. Einstellungen bei 1280 und 1030 px mit dem Clickdummy verglichen.

- Nachprüfung auf `427124dc`: Die Zustellansicht bestand ihre drei Komponententests. Fake-E2E 42 bestätigte Senden, Wiederholen und Stoppen (`run-n1VuMQ`). 06 und 08 sind geschlossen.
