# 183: Absturzberichte, nur lokal

**What to build:** Absturzberichte, nur lokal.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.3, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.3; Review 8.1, 8.3. **Was:** `crashReporter.start({ uploadToServer: false })` vor `ready` (heute gibt es keinen); der Ordner ist aus dem Menü „Diagnose“ erreichbar; alte Berichte werden wie Diagnosen aufgeräumt. Hinweise der Versionsnotizen von Electron 45 zum Paket unter Windows beachten.

## Abnahmekriterien

- [ ] Ein absichtlicher Absturz des Hauptprozesses im entwickelten Build hinterlässt einen Bericht; nichts verlässt den Rechner (kein Ziel konfiguriert, im Ticket belegt).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
