---
stage: verify
---

# 28: Chat am Handy: sehen, was der Agent tut, und sicher antworten

**What to build:** Am Handy sieht man im Chat, was der Agent gerade tut und wie es ausging, antwortet mit einem Tipper, ohne aus Versehen etwas freizugeben, und behält beim Tippen den Verlauf im Blick.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 17 bis 19

**Anforderungen:** A5

## Abnahmekriterien

- [x] Ein Chat zeigt Werkzeuge mit maskiertem Ziel, im Lauf das letzte Werkzeug mit der Laufzeit und danach, ob der Auftrag scheiterte oder unterbrochen wurde. Ältere Einträge lassen sich nachladen.
  - Prüfung: review · Unit- und Komponententest · studio
- [x] „Einmal erlauben“ wirkt mit einem Tipper, „Alles erlauben“ erst nach einer Rückfrage. In den ersten 600 ms nach ihrem Erscheinen nehmen Freigabe, Rückfrage und „Unterbrechen“ nichts an.
  - Prüfung: critical · Komponententest, Doppeltipp im Browser · studio
- [x] Der eigene Text steht sofort im Verlauf; kommt er nicht an, steht er wieder im Feld.
  - Prüfung: standard · Komponententest · studio
- [x] Von 320 bis 430 px Breite ist jeder Reiter ganz sichtbar. Neben der Tastatur bleibt mehr als die Hälfte der sichtbaren Höhe für den Verlauf.
  - Prüfung: standard · Messung im Browser · studio
- [x] Wer weiter oben liest, bleibt dort, auch wenn eine Anfrage kommt; ein Knopf sagt, was unten wartet.
  - Prüfung: standard · Komponententest, Browser · studio
- [x] Antworten und Codeblöcke lassen sich kopieren. Eine fertige Antwort wird einmal vorgelesen.
  - Prüfung: standard · Komponententest · studio

## Comments

- Gebaut in PR #372 nach einem Review mit zwei unabhängigen Gutachten (23 von 40 Punkten) und einer Webrecherche.
- Gemessen in Chromium, vorher und nachher, Anteil des Verlaufs an der Höhe: 390×844 67 % und 72 %, neben der Tastatur (390×430) 36 % und 72 %, 320×568 51 % und 59 %, quer (844×390) 29 % und 58 %.
- Am echten iPhone offen: Tastatur in Safari und VoiceOver.
- Beleg: „Entwurf grün“ für `7296677a7` ([Lauf 51766594171](https://github.com/MichaelKayos/Minimap/actions/runs/51766594171)), mit den betroffenen Unit- und E2E-Tests. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
