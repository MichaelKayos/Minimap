---
stage: verify
---

# 47: Titelleiste, Eingabefeld und Navigation wie in einer iOS-App

**What to build:** Jede Ansicht der Handyseite hat eine Titelleiste mit Zurück, Name und Aktionen, darunter Inhalt, Eingabefeld und unten die Navigation.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 44, 45, 49

**Anforderungen:** A1

## Abnahmekriterien

- [x] Chat, Sessions, Backlog und Gerät stehen unten und bleiben auch über Geöffnetem stehen; beim Tippen fehlen sie.
  - Prüfung: standard · Komponententest und Bilder · `Home.test.ts`, `VisibleArea.test.ts`
- [x] Geöffnetes führt links oben zurück, der Fokus geht auf die Zeile, von der man kam.
  - Prüfung: standard · Komponententest · `ViewFocus.test.ts`
- [x] Bei 320, 390 und 1180 px Breite und quer läuft nichts über, und jedes Ziel der Titelleiste und Navigation ist 44 px groß.
  - Prüfung: standard · Messung im Browser · Handyseite mit Beispieldaten
- [ ] Auf dem iPhone geht die Statusleiste ohne Kante in die Seite über.
  - Prüfung: review · am Gerät · Seite vom Home-Bildschirm

## Comments

- Vom Nutzer am 25.12.2026 beauftragt; Vorbilder sind die Bilder beider Apps im App Store.
