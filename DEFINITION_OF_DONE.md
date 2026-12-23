---
kind: definition-of-done
schema_version: 1
applies_to:
  - prepare-pr-review
  - prove-pr-done
updated: 2026-12-20
---

# Definition of Done

Ein Pull Request ist fertig, wenn jede Regel unten auf seinem letzten Commit erfüllt ist. `prepare-pr-review` setzt die Stufe `stage:in-review` erst, wenn es jede Regel erfüllt sieht; `prove-pr-done` belegt jede Regel einzeln, bevor es `done` setzt. Regeln sind die Punkte unter `## Regeln`, je eine Zeile, prüfbar ohne Rückfrage. Pflegen: Punkte ergänzen, ändern oder streichen und `updated` setzen.

## Regeln

- `CI grün` ist auf dem letzten Commit des PRs bestanden.
- `npm run quality:change` fügt keinen Befund hinzu.
- Jedes Ticket des PRs steht in der Prüfspalte (`stage: verify`), seine erfüllten Kriterien sind angehakt und unter `## Comments` mit Commit und Befehlsergebnissen belegt.
- Abweichungen, bekannte Grenzen und nicht Geprüftes stehen unter `## Comments` des Tickets.
- Texte der Oberfläche kommen nur aus den Katalogen `src/shared/i18n/de/` und `src/shared/i18n/en/`.
- Neue oder geänderte Logik hat Unit-Tests; ein geänderter Ablauf mit Nutzerauslöser hat eine E2E-Journey nach `docs/e2e-teststrategie.md`.
- Die Beschreibung des PRs nennt Änderung, Tickets, Prüfung und was von Hand zu prüfen ist.
- Der Branch liegt nicht hinter seiner Basis.
