# 21: „Nur offene“ gemerkt und ohne Springen

**Früher:** `ai-workflow/21`

**What to build:** Der Schalter **Nur offene** wird in den Einstellungen des Nutzers gemerkt und gilt in jedem Board gleich. Beim Umschalten bleibt er an seinem Platz. Siehe [Spezifikation](../specs/ai-workflow.md).

**Type:** task

**Blocked by:** 19

**Status:** resolved

## Abnahmekriterien

- [x] **Nur offene** steht nach dem Umschalten in `settings.json` im Profilordner und ist nach einem Neustart so, wie er zuletzt war.
- [x] Der Schalter gilt für alle Boards und Fenster: Ein anderes Feature öffnet mit derselben Einstellung, ein Wechsel des Features setzt ihn nicht zurück.
- [x] Beim Umschalten springt der Schalter nicht in die Zeile darüber, auch wenn der Zähler länger wird.

## Comments

- Ursache des Springens: Die Filterzeile war nur so breit wie ihr Inhalt. Vor dem Umschalten stand der Schalter unter der Suche, der längere Zähler machte die Zeile breiter, und er rückte neben die Suche. Jetzt nimmt die Zeile die ganze Breite des Kopfes.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` (Position des Schalters, `settings.json`, zweites Board). Den Neustart prüft die E2E nur über die Datei, die beim Start gelesen wird.
