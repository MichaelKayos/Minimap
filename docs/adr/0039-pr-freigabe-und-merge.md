# PR-Freigabe und Integration sind getrennte Entscheidungen

## Anlass

PR 112 verbindet Arbeitsstände mit lokalen Inkrementen und GitHub. Eine Freigabe überlebt einen Wechsel des Arbeitsstands. Ein anderer Commit oder eine verschobene Basis kann das geprüfte Ergebnis verändern.

## Entscheidung

Der Hauptprozess bestimmt das Projekt über die vorhandene Projektbindung (ADR 0027). Ein lokaler Record unter `.minimap/pull-requests/` liefert die fachliche Identität. Der Pfad einer Arbeitskopie stammt aus Git und dem bestätigten Bestand der Umgebung. Die in einer Datei genannte Arbeitskopie verleiht keine Rechte.

Der Arbeitsstand bleibt unabhängig vom einzelnen Inkrement bestehen. Die Rangfolge gilt für offene PRs eines lokalen Projekts. Ein Verschieben verändert nur die übergebenen Positionen. Private Notizen, Freigaben, Favoriten, Rang und Sessionverweise bleiben im Profil. Zum Veröffentlichen gelangen nur die in der Vorschau gezeigten PR-Inhalte und die ausdrücklich zum Push gewählten Commits nach außen.

Eine Freigabe gilt für die Kombination aus Quell- und Zielcommit. Ein Merge verlangt einen zweiten ausdrücklichen Auftrag. Vor der Integration prüft der Hauptprozess Sperren, Pflichtprüfungen und die erwarteten Spitzen erneut. Lokale Merges verwenden einen vorab berechneten Baum und einen Squash- oder Merge-Commit. Bei ausgechecktem Ziel darf Git nur im Schnellvorlauf integrieren, bei nicht ausgechecktem Ziel setzt es die Referenz mit der erwarteten alten Spitze. Für GitHub gelten das bestätigte Konto, Repository und die Regeln des Zielservers. Ein unklarer Ausgang wird erneut gelesen, nie blind wiederholt.

## Folgen

Bei einer geänderten Basis verfällt die bestehende Freigabe. Gleiche Commit-Spitzen allein belegen keinen früheren Merge. Nach einem externen Squash bleibt die Entscheidung beim Nutzer. Der bestätigte Abschluss wird lokal gemerkt, ohne die bereits integrierte Quelldatei erneut zu verändern. Ticketabnahme, Entfernen einer Arbeitskopie und Abschluss eines Arbeitsstands sind jeweils separate Vorgänge.

Quellen sind der [PR-Vertrag](../../.scratch/native-pull-requests/specs/vertrag.md), die [Entscheidungen](../../.scratch/native-pull-requests/specs/entscheidungen.md) und die [Zuordnung der Arbeitskopien](0032-arbeitsstaende-und-worktrees.md).
