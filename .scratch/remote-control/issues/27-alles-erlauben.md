---
stage: verify
---

# 27: Alles erlauben

**What to build:** Wer nicht jede Aktion einzeln freigeben will, erlaubt einem Chat alles, am Handy und am Rechner, und nimmt es jederzeit zurück.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidung 16

**Anforderungen:** A5

## Abnahmekriterien

- [x] „Alles erlauben“ gibt die offene und jede weitere Freigabe für Befehl, Datei und Werkzeug im Chat; eine Frage an den Nutzer bleibt offen.
  - Prüfung: critical · Unit-Test · studio
- [x] Es endet mit dem Chat, steht in keiner Datei und lässt sich am Rechner und am Handy zurücknehmen; danach fragt der Chat wieder.
  - Prüfung: critical · Unit- und Komponententest · studio
- [x] Vom Handy geht es nur mit dem Recht „Freigaben und Terminaleingaben“, auch als Berechtigung beim Start; geprüft am Rechner.
  - Prüfung: critical · Unit-Test des Servers · studio
- [x] Ohne eigene Wahl beginnt ein Chat weiter mit „Erst fragen“.
  - Prüfung: standard · Unit-Test · studio
- [x] Ob ein Chat alles darf, steht als Wort am Eingabefeld, am Rechner und am Handy.
  - Prüfung: standard · Komponententest · studio

## Comments

- Gebaut in PR #372. Der Anbieter läuft im fragenden Profil; Minimap antwortet selbst, nach denselben Prüfungen von Konto, Ordner und Ausgangsstand wie bei einem Klick.
- Belege: CI-Lauf 51752904323 für `7e230a058`, „Entwurf grün“. Der Nutzer meldet am 25.12.2026 aus der laufenden App, dass alles funktioniert.
