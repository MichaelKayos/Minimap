---
stage: verify
---

# 39: Der Kopf bleibt am iPhone ganz sichtbar

**What to build:** Reiter und Kopf stehen am iPhone immer vollständig unter der Statusleiste, auch beim Tippen und nachdem die Tastatur zuging.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 19

**Anforderungen:** A1

## Abnahmekriterien

- [x] Verschiebt Safari die Seite für die Tastatur, folgt der Kopf; ein Rest nach dem Schließen schneidet ihn nicht ab.
  - Prüfung: standard · Komponententest · `VisibleArea.test.ts`
- [x] Unter Uhr und Kamera steht nichts, auch wenn beim Tippen die Reiter fehlen.
  - Prüfung: standard · Messung in Chromium mit 59 px Rand · Kommentar
- [ ] Am echten iPhone geprüft, in Safari und vom Home-Bildschirm.
  - Prüfung: review · von Hand · Nutzer

## Comments

- 25.12.2026: Der Versatz der Seite galt nur bei erkannter Tastatur und nur gegen das Layoutfenster; rollte Safari die Seite selbst oder blieb ein Rest stehen (WebKit 297779), ragte der Kopf oben hinaus. Den Rand unter der Uhr trugen nur die Reiter, die beim Tippen fehlen. Gemessen in WebKit (Playwright): Seite um 302 px gerollt, Kopf bei 0.
- 25.12.2026, Rückmeldung des Nutzers: Vom Home-Bildschirm aus liegt die Statusleiste weiter über den Reitern. iOS meldet dort oft einen Rand von 0 (WebKit 301994, offen). Die Seite hält jetzt mindestens 32 px frei, 62 px, wenn sie den ganzen Bildschirm einnimmt (`phone/status-bar.ts`). In WebKit gemessen, am iPhone noch zu prüfen.
