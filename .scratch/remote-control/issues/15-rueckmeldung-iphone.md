---
stage: verify
---

# 15: Rückmeldung vom iPhone: Chat statt Formular, kurzer Code, Safari

**What to build:** Eine neue Session beginnt auf dem Handy direkt im Chat, die Reiter stehen oben, und ein iPhone koppelt mit kurzem Code oder QR-Code im richtigen Browser.

**Type:** task

**Blocked by:** 03, 10

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 12, 13, 14, 15

**Anforderungen:** A3

## Abnahmekriterien

- [x] „Neue Session“ zeigt auf dem Handy nur den neuen Chat mit dem Eingabefeld unten, nicht neben der Liste.
  - Prüfung: standard · Komponententest und Bild bei 320 und 390 px · studio
  - Beleg: test · tests/unit/renderer/src/phone/NewSession.test.ts („verdeckt die Liste, statt sich auf dem Handy daneben zu stellen“) · 46cdda56a
- [x] Die Reiter stehen oben und bleiben im geöffneten Chat erreichbar.
  - Prüfung: standard · Bild bei 390 px · studio
  - Beleg: test · tests/unit/renderer/src/phone/PhoneApp.test.ts; Bild der gebauten Seite in Chromium bei 390 px angesehen · 46cdda56a
- [x] Der Zugangscode hat sechs Ziffern, gilt einmal und endet nach fünf falschen Eingaben.
  - Prüfung: critical · Test der Kopplung · manual
  - Beleg: test · tests/unit/main/adapters/remote-control/identity.test.ts („gibt einen kurzen Code aus und beendet ihn nach fünf falschen, bis ein neuer kommt“, „koppelt über HTTPS nur einmal, merkt sich das Handy je Profil und widerruft den Zugang“) · 46cdda56a
- [x] Auf dem iPhone verbraucht das Öffnen des QR-Codes den Code nicht; „In Safari öffnen“ meldet in Safari an.
  - Prüfung: standard · Test und ein echtes iPhone · manual
  - Beleg: test · tests/unit/renderer/src/phone/PhoneApp.test.ts („löst den Code auf dem iPhone erst nach der Wahl ein und führt mit ihm nach Safari“) · 46cdda56a
  - Beleg: manual · Nutzer nach dem Test der neu gebauten Version am 24.12.2026: „passt alles“

## Comments

- Der Nutzer nannte zum iPhone weder iOS-Version noch Scanner; bekannt ist nur sein Urteil „passt alles“.
- Volle Prüfung auf `478ec26d7`: Lauf 51651349550.
- „In Safari öffnen“ nutzt das Schema `x-safari-https`. Apple dokumentiert es nicht; Berichte nennen iOS 17 und 18, zu iOS 26 fehlt ein Beleg. Darum gibt es „Hier verbinden“ und den Code zum Abtippen.
- Ursache des schmalen Formulars: `PhoneApp.vue` verdeckte die Liste nur bei geöffneter Session oder Pull Request, nicht bei „Neue Session“. Test in `NewSession.test.ts`.
