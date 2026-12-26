---
stage: verify
---

# 29: Hauptchat: die Handyseite beginnt mit dem Gespräch

**What to build:** Wer die Handyseite öffnet, schreibt sofort in das eine, dauerhafte Gespräch seines Projekts und zweigt daraus Sessions und Ideen ab.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 20, 21, 24

**Anforderungen:** A1

## Abnahmekriterien

- [x] Die Seite öffnet mit „Chat“: ohne Hauptchat nur das Eingabefeld, sonst der laufende. Bei mehreren Projekten lässt sich wechseln.
  - Prüfung: standard · Komponententest, Browser · studio
- [x] Je Projekt gibt es einen Hauptchat. Er geht nach seinem Ende weiter und beginnt erst neu, wenn der alte archiviert ist.
  - Prüfung: critical · Unit-Test · studio
- [x] „Abzweigen“ beginnt eine Session oder Idee, auf Wunsch mit letzter Nachricht und Antwort; der Hauptchat läuft weiter.
  - Prüfung: review · Unit- und Komponententest · studio
- [x] Das Eingabefeld hat keine eigene Fläche und keine Trennlinie. Bei 390×844 bleiben dem Verlauf mindestens zwei Drittel der Höhe.
  - Prüfung: standard · Messung im Browser · studio

## Comments

- Gebaut in PR #372. Gemessen in Chromium, Anteil des Verlaufs an der Höhe: 390×844 73 %, neben der Tastatur (390×430) 72 %, 320×568 59 %, quer (844×390) 58 %, breit (1180×820) 71 %.
- Am Rechner steht der Hauptchat als Session „Minimap“; ein eigener Einstieg dort ist offen.
- Beleg: „Entwurf grün“ für `7296677a7` ([Lauf 51766594171](https://github.com/MichaelKayos/Minimap/actions/runs/51766594171)), mit den betroffenen Unit- und E2E-Tests. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
- 26.12.2026: Den Hauptchat gibt es nicht mehr; seine Kriterien gelten für jeden Chat, siehe Tickets 67 und 69.
