# 80: Ordnerregel der Oberfläche aufschreiben und anwenden

**What to build:** Ordnerregel der Oberfläche aufschreiben und anwenden.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.10; Review 6, 7; „Stand nach Welle 0“ (reine Module importieren Composables). **Was:** Die Regel in `docs/architecture.md`: was in `components/<bereich>/`, `stores/`, `composables/` und den Ordnern für reine Module liegt. Anwenden: die 22 reinen `.ts`-Dateien aus `components/workflow/` nach `workflow/`, die eine aus `components/setup/` ebenso; `components/ui/` für Bausteine (`AppIcon`, `LoadingNotice`, `ErrorDetails`, `ContextMenu`, `ModalDialog`); `start/` teilen; `ReadingView` und Vorschau dorthin, wo ihre Logik liegt; `shell/` nach Aufgabe. Reine Module importieren keine Composables mehr, oder die Regel sagt, warum sie es dürfen. Tests ziehen gespiegelt mit.

## Abnahmekriterien

- [ ] Ein Unteragent ohne Vorwissen ordnet zehn genannte Dateien nur nach der Regel dem richtigen Ordner zu.
- [ ] Reine Module unter `components/`: null; fallow und ESLint prüfen die Schichten nach demselben Modell.
- [ ] Reine Umzüge: kein Verhalten geändert, ein Commit je Schritt; `npm run budget` unverändert.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
