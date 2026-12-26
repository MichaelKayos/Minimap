---
stage: verify
---

# 51: Bilder in Nachrichten vom Handy

**What to build:** Bilder lassen sich im Eingabefeld einfügen oder aus den Fotos wählen und gehen mit der Nachricht an den Agenten.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 51, 52, 53

**Anforderungen:** A1

## Abnahmekriterien

- [x] Ein eingefügtes Bild steht als Vorschau über dem Text, lässt sich entfernen und geht mit der Nachricht hinaus, im Chat wie beim Start einer Session.
  - Prüfung: standard · Komponententest · `Images.test.ts`
- [x] Hinter dem Plus stehen „Einfügen“ und „Foto“.
  - Prüfung: standard · Komponententest und Bilder · `Images.test.ts`
- [x] Der Agent erhält jedes Bild als Anhang; der Verlauf nennt ihre Zahl.
  - Prüfung: standard · Unit-Test · `images.test.ts` (main), `chat-history.test.ts`
- [x] Bleibt eine Nachricht oder ein Start liegen, bleiben Text und Bilder stehen.
  - Prüfung: critical · Komponententest · `Images.test.ts`
- [x] Liest das Modell keine Bilder oder läuft ein Auftrag, steht das da, und nichts geht ohne die Bilder hinaus. Der Rechner prüft es noch einmal.
  - Prüfung: critical · Unit- und Komponententest · `images.test.ts`, `Images.test.ts`
- [x] Der Rechner nimmt nur an `/prompt` und `/start` große Anfragen an, höchstens fünf Bilder in einem der erlaubten Formate.
  - Prüfung: critical · Unit-Test · `image-bodies.test.ts`, `images.test.ts` (shared)
- [ ] Ein Bildschirmfoto vom iPhone lässt sich am Gerät einfügen und kommt an.
  - Prüfung: review · am Gerät · Nutzer

## Comments

- Vom Nutzer am 25.12.2026: „ich kann keine bilder in den composer pasten, das ist aber ein wichtige feature für mich“.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)). Offen: das Einfügen am eigenen iPhone.
