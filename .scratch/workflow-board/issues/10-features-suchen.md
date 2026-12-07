# 10: Features in der Übersicht suchen

**Früher:** `ai-workflow/10`

**What to build:** Die Feature-Übersicht bekommt ein Suchfeld wie das Board. Es findet Features nach Name, Ordner, Pfad und Beschreibung. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 03

**Status:** resolved

## Abnahmekriterien

- [x] Die Suche filtert nach Name, Ordner, Pfad und Beschreibung, ohne Groß- und Kleinschreibung zu unterscheiden.
- [x] Die Überschrift nennt beim Suchen „x von y Features“. Ohne Treffer steht ein Hinweis mit dem Suchbegriff.
- [x] Enter öffnet den ersten Treffer. Die Suche bleibt beim Weg ins Board und zurück erhalten.
- [x] Neue Texte liegen in beiden Sprachkatalogen.

## Comments

- Logik in `matchesFeature` (`src/shared/workflow/board.ts`), Zustand `featureQuery` im Workflow-Store.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
