---
stage: verify
---

# 54: Eine Nachricht kommt genau einmal an

**What to build:** Reißt die Verbindung beim Senden ab, klärt das Handy selbst, ob die Nachricht ankam, und schickt sie nur dann noch einmal, wenn der Rechner sie nicht kennt. Dazu die übrigen Befunde aus Critique und Qualitätsreview.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 54, 55, 56

**Anforderungen:** A1

## Abnahmekriterien

- [x] Dieselbe Nachricht erreicht den Agenten nur einmal, auch wenn sie nach einem Abriss zweimal ankommt.
  - Prüfung: critical · Unit-Test · `outcomes.test.ts`, `sessions.node.test.ts`
- [x] Bleibt offen, ob sie ankam, steht das da, und der Text bleibt stehen.
  - Prüfung: critical · Unit-Test · `sessions.node.test.ts`
- [x] Während ein Start noch läuft, geht nur seine Kennung erneut hinaus, nicht die Bilder.
  - Prüfung: standard · Unit-Test · `sessions.node.test.ts`
- [x] Das Lesen eines Chats fragt einen Anbieter höchstens alle fünf Minuten nach seinen Modellen und wartet danach nie darauf.
  - Prüfung: standard · Unit-Test · `images.test.ts` (main)
- [x] Ohne das Recht, Sessions zu starten, lehnt der Rechner einen Start ab, bevor er ihn liest.
  - Prüfung: critical · Unit-Test · `starts.test.ts`
- [x] Ein angehängtes Bild löst den Verlauf nicht vom Ende; nach dem Entfernen steht der Fokus auf dem nächsten Bild oder im Textfeld.
  - Prüfung: standard · Komponententest und Bilder · `Images.test.ts`
- [x] Der Stand eines Pull Requests steht in der Titelleiste, auch quer.
  - Prüfung: standard · Bilder

## Comments

- Critique vom 25.12.2026: 28 von 40 Punkten, kein P0, ein P1 (Hinweis versprach ein Senden, das es nicht gab), sechs P2. Behoben außer: Ansicht auf breiten Bildschirmen, Ansage der Leiste auf dem iPad.
- Review nach ISO/IEC 25010 vom 25.12.2026: kein P0, zwei P1 (Anbieterabfrage beim Lesen, ungewisser Versand), acht P2. Offen: Große Anfragen sind nur durch die Zahl der Verbindungen begrenzt, je Anfrage rund 6 MB von gekoppelten Geräten.
- Nicht geprüft: Screenreader, große Schrift und das eigene iPhone.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)).
