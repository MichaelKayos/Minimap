---
stage: verify
---
# 08: Kontowahl im Startdialog und Standardkonto je Ordner

**What to build:** Der Startdialog bietet bei mehreren Konten eine Kontowahl, vorbelegt mit dem Standardkonto des Ordners, und Autopilot, Inbox und Workflows nehmen immer dieses Standardkonto.

**Type:** task

**Blocked by:** 04, 05, 06, 07, 09

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q3, Q7, Q15, C3, C4, D15 · [Clickdummy](../prototype/kontenliste/README.md) · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Hat ein Anbieter mehr als ein Konto, zeigt der Startdialog die Kontowahl, sonst nicht. Vorbelegt ist das Standardkonto des Ordners, sonst das globale (Q3).
  - Prüfung: standard · Komponententest · studio
- [x] Ein abgemeldetes Konto ist wählbar und zeigt „Anmelden …“. Nach der Anmeldung geht der Start mit allen Eingaben weiter (D15).
  - Prüfung: review · Komponententest Wahl, Anmeldung, Start · studio
- [x] Konten in den übrigen nicht bereiten Zuständen erscheinen mit ihrem Zustand und sind nicht wählbar.
  - Prüfung: standard · Komponententest je Zustand · studio
- [x] Die Kontowahl steht unter der Statuszeile von Anbieter und Art, darunter die Kontingentfenster des gewählten Kontos. Ist das vorbelegte Konto nicht bereit, bleibt es gewählt und „Starten“ gesperrt (C3). Gebaut aus `AccountChoice.vue` des Clickdummys.
  - Prüfung: standard · Komponententest mit Standardkonto am Limit · studio
- [x] Das Standardkonto je Ordner liegt nur in den App-Daten, nie im Repository (Q15).
  - Prüfung: standard · Test des Speicherorts · manual
- [x] Autopilot, Inbox und Workflows starten nur im Standardkonto des Ordners. Ist es nicht bereit, wartet der Lauf mit „braucht dich“ und dem Kontozustand als Grund und weicht nie auf ein anderes Konto aus.
  - Prüfung: critical · Test mit zwei Konten, eines abgemeldet · manual
- [x] Chat und Terminal starten im gewählten Konto, auch mehrere Konten gleichzeitig im selben Ordner (D15).
  - Prüfung: review · E2E-Journey mit drei Testkonten, Chat und Terminal · studio
- [x] Tickets und Vorlagen speichern kein Konto.
  - Prüfung: standard · Review der Formate · manual

## Comments

2026-12-20: Wartet auf den Clickdummy (05). Nach dessen Abnahme Kriterien abgleichen und an den Autopilot übergeben.

2026-12-20: Clickdummy abgenommen (05), Kriterien abgeglichen (C3, C4). Übergabe an den Autopilot.

2026-12-23: Mit dem Code nach dem Merge von main (`e828d7da6`) abgeglichen, Kriterien und Blocker angepasst (Entwurf, D1 bis D11).

2026-12-24: Gebaut in Welle 6, Prüfung am Ende. Commits `5a8d118eb` bis `4b1882a93`. „Nicht erreichbar“ heißt, der Ordner des Kontos ist nicht zugänglich; antwortet nur `auth status` nicht, bleibt das Konto wählbar und startet (D14). Ein entferntes Standardkonto bleibt gewählt und sperrt, bis der Nutzer ein anderes nimmt. Auch Assistenten, Commit-Vorschlag, Schnellstart und Chats ohne Dialog nehmen das Standardkonto des Ordners. Grenze: Die Anzeige „Standard – jetzt …“ kommt aus dem ersten Konto.

2026-12-24: Prüfung: alle Kriterien erfüllt (`NewSessionDialog.accounts.test.ts`, Journey `konto-waehlen.e2e.mjs`). Die Journey fand einen Fehler: Das Terminal zum Anmelden im Startdialog nahm weder Tasten noch Einfügen an; behoben in `73572081e`. Abweichung vom Clickdummy: Kontingentfenster stehen auch bei einem Konto am Limit. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
