# 34: Esc in einer Rückfrage verlässt vermutlich auch die Leseansicht

**What to build:** Liegt über der Leseansicht eine Rückfrage (Beenden, Stoppen, Nachfrage, Fehlersuche) und der Nutzer drückt Esc, schließt sich vermutlich nicht nur der Dialog, sondern auch die Leseansicht. Aus dem Code gelesen, nicht nachgestellt.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../technik/specs/fundament.md), Welle 0.

## Was passiert

Liegt über der Leseansicht eine Rückfrage (Beenden, Stoppen, Nachfrage, Fehlersuche) und der Nutzer drückt Esc, schließt sich vermutlich nicht nur der Dialog, sondern auch die Leseansicht. Aus dem Code gelesen, nicht nachgestellt.

## Was passieren sollte

Esc schließt nur den obersten Dialog.

## Schritte zum Nachstellen

1. Eine Session in der Leseansicht öffnen.
2. Die App beenden wollen, sodass die Rückfrage erscheint.
3. Esc drücken.

## Entwurf

- Der Esc-Schutz in `src/renderer/src/components/ReadingView.vue:179-181` nennt vier Schalter und lässt `dialog:modal` aus; `FilePreview.vue:182` prüft es. Die Dialoge für Beenden, Stoppen, Nachfrage und Fehlersuche halten das Tastenereignis nicht an.
- Zuerst nachstellen. Lässt es sich nicht nachstellen: unter `## Comments` festhalten, warum, und den Status auf `needs-info` setzen.
- Kleine Behebung hier: dieselbe Prüfung wie in `FilePreview.vue`. Die gemeinsame Lösung (Overlay-Stapel) ist ein eigenes Ticket.

## Abnahmekriterien

- [ ] Ein Komponententest stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
