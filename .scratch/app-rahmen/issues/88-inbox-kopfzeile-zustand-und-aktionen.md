---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 88: Inbox: Pausieren, Notstopp und Einrichtung in der Inbox selbst

**What to build:** Pausieren und Notstopp stehen als Aktionen in der Kopfzeile der Inbox; ist sie pausiert, steht dort das Statuswort. „Projekt einrichten“ und „Migration prüfen“ stehen in der Inbox selbst (etwa im Menü der Kopfzeile), nicht mehr in den Einstellungen.

**Type:** task

**Blocked by:** 87

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 6, 12, 13. Kein Clickdummy für die Kopfzeile; Form nach DESIGN.md (ein Primärknopf je Ansicht, Zustand als Wort).

## Abnahmekriterien

- [x] Pausieren und Notstopp in der Kopfzeile der Inbox mit derselben Wirkung wie bisher; pausiert steht „Pausiert“ als Wort (Unit-Test)
- [x] „Projekt einrichten“ und „Migration prüfen“ sind aus der Inbox heraus erreichbar und stehen nicht in den Einstellungen (Unit-Test)
- [x] Notstopp fragt wie bisher nach, bevor er wirkt (bestehende Tests grün)
- [ ] Von Hand: Kopfzeile in der App angesehen (kein abgenommener Entwurf)
- [x] Texte aus dem Katalog de und en
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 3, Prüfung am Ende. Commits 47f64c1b8, eb7bf33db, 92375be63, 83326e09b (Merge eea44e515). Pause je Agent im Profil des Agenten (Agentenverzeichnis); Einrichten und Migration im Menü „Weitere Aktionen“ der Kopfzeile; „In Arbeit · n“ entfällt.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: Von Hand: Kopfzeile in der App angesehen (kein abgenom.
