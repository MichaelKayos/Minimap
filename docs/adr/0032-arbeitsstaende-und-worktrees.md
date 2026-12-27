# Ein gemeinsamer Einstieg für Arbeitsstände und Worktrees

17. Dezember 2026 · [M15, D46](../../.scratch/native-agent-sessions/specs/m15-entscheidungen.md) · Die gemeinsame Navigation und die Zuordnung im Clickdummy sind visuell abgenommen. Die Umsetzung steht aus.

## Entscheidung

„Arbeitsstände“ übernimmt die Worktree-Ansicht. Der eigene Worktree-Eintrag im Ribbon entfällt. Das bestehende [Projektmodell](0027-arbeitsstand-und-projekt.md) unterscheidet weiterhin den langfristigen Arbeitsstand und die konkrete Arbeitskopie. Ein Hauptordner ohne Repository kann Arbeitsstände enthalten. Die [Git-Voraussetzung](0024-git-voraussetzung.md) für Entwicklungsarbeit bleibt bestehen.

## Ausgestaltung für die Umsetzung

Die linke Navigation führt eine eigene aufklappbare Worktree-Gruppe im gemeinsamen Bereich. Die Vorschau im Hauptbereich zeigt die Arbeitskopie und ihre zugeordneten Vorhaben. Zuordnungen sind optional und verweisen auf stabile lokale IDs. Ein Index für beide Leserichtungen verhindert widersprüchliche Listen. Besitzer eines Worktrees, Branchname, Lebenszyklus eines Arbeitsstands und Sessionfreigabe behalten jeweils ihre Bedeutung. Die Zuordnung verleiht keinen Dateizugriff. Kein automatischer Wechsel des Arbeitsordners.

Die [bestehende Liste](../../src/renderer/src/components/sessions/WorktreeList.vue), ihre Stores, [Menüregeln](../../src/shared/worktree-menu-commands.ts), Sperren, Vorbereitung und Dialoge werden weiterverwendet. Es gibt keinen zweiten Git-Bestand oder zweiten Ablageort. Der gemeinsame rechte Seitenbereich bleibt verfügbar. Die Kosten sind zusätzliche Zustände für Vorschau, aktuelle Kopie und Verknüpfung.

## Kompatibilität

Die bisherigen [Ribbon-IDs](../../src/shared/ribbon-areas.ts) sind gespeichert. Anzeige und gespeicherter Altwert müssen getrennt behandelt werden. Der frühere Wert `worktrees` öffnet künftig Arbeitsstände mit aufgeklappter Worktree-Gruppe. Der bestehende [Befehl](../../src/shared/app-menu-commands.ts) und [Suchtreffer](../../src/renderer/src/search/sources/worktrees.ts) führen direkt dorthin. Ein fehlender Treffer zeigt einen nachvollziehbaren Zustand. Andere gespeicherte Bereiche behalten ihre Identität.

Die neue Navigation löst die bisherige Platzierung in einem eigenen Ribbon-Bereich für M15 ab. Die fachlichen Funktionen aus [Worktree Management](../../.scratch/worktree-management/spec.md) bleiben erhalten. [74](../../.scratch/native-agent-sessions/issues/74-worktree-navigation.md) und [75](../../.scratch/native-agent-sessions/issues/75-worktree-zuordnung.md) prüfen Migration und Funktionsumfang getrennt.
