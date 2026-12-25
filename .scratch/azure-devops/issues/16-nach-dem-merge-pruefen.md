# 16: Azure DevOps auf macOS, ohne Leserecht und mit einem Nutzer prüfen

**What to build:** Ein Mensch prüft nach dem Merge, was auf dem Rechner der Entwicklung nicht ging, und hält das Ergebnis fest.

**Type:** review

**Blocked by:** 08

**Status:** ready-for-human

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidung 44

**Anforderungen:** A3, A7, A9

## Abnahmekriterien

- [ ] Verbinden, Abrufen und Checks gelingen unter macOS mit echtem az.
  - Prüfung: critical · Ergebnis unter Comments · manual
- [ ] Mit einem Konto ohne Leserecht am Projekt nennt Minimap den Grund als Wort.
  - Prüfung: critical · Text und Vorgang unter Comments · manual
- [ ] Ein Branch geht mit `git push` zu Azure DevOps und wird danach als Entwurf veröffentlicht.
  - Prüfung: critical · Commit beim Dienst ist der bestätigte · manual
- [ ] Ein Feld mit Markdown und eine Build-Policy erscheinen richtig; Abweichungen sind Tickets.
  - Prüfung: standard · Antwort im Dossier · manual
- [ ] Ein Nutzer mit eigenem Azure-Projekt beantwortet die drei Fragen der Hypothese in Minimap; das Ergebnis steht unter Wirkung im Plan.
  - Prüfung: critical · Beobachtung ist festgehalten · manual

## Comments

2026-12-25 · Aus Ticket 08 herausgelöst: Der Nutzer lässt den Merge nicht darauf warten.
