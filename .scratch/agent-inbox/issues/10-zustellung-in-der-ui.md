# 10: Zustellung in der Oberfläche

**What to build:** Zustellwörter unter Nachrichten, laufende Antwort, Zustelldetails mit Ausführen, Erneut ausführen, Stoppen und Abbrechen, Einstellungen der Inbox und der Beenden-Dialog.

**Type:** task

**Blocked by:** 06, 08

**Status:** needs-triage

Plan: [spec.md](../spec.md), §5.3, §7, Q12, Q13, Q19, Q27, MI-08, MI-10, MI-14. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Unter jeder Nachricht an Agenten steht je Empfänger ein Zustellwort (Q13); Klick öffnet die Zustelldetails (UI09) mit Zustand, Versuch, Zeit, Grund und den passenden Aktionen.
- [ ] Eine laufende Antwort steht als *in Arbeit* mit wachsendem Text; Neuzeichnen verliert keine Klicks.
- [ ] Die Kette zeigt *angehalten* mit erreichter Grenze; Details zeigen Teilnehmer, Modus, Referenzen, Offenes und Grenzen.
- [ ] Einstellungen (UI10): „Alle Inbox-Turns anhalten“, die fünf Grenzen, Provider mit Anmeldezustand; Änderungen gelten mit „Übernehmen“; nur beschriftete Schalter (Q27).
- [ ] Der Beenden-Dialog nennt laufende Inbox-Turns (Q12).
- [ ] Liste unterscheidet ungelesen, braucht dich, in Arbeit und Fehler (MI-14).
- [ ] Komponententests; e2e mit Ersatz-Runtime: senden, Antwort, Fehler, Erneut ausführen, Stoppen.

## Comments
