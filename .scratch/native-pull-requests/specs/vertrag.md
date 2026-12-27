# Arbeitsstand und PR-Datensatz

## Identität und Umfang

[ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) gibt dem Arbeitsstand eine stabile Identität im Projekt. Der Haupt-Worktree ist seine bevorzugte Arbeitskopie für Git-Arbeit. Ein Umzug ändert die Identität nicht. Ohne Repository bleiben Planung und Lesen möglich. Vor Git-Aktionen ist eine geeignete Arbeitskopie erforderlich.

Der Arbeitsstand referenziert Epic-IDs, Features und Tickets des Boards. Beim Anzeigen wird die Vereinigung der aktuell enthaltenen Tickets gebildet. Bei verschwundenen Quellen bleiben Verweis und Hinweis erhalten. Die explizite Auswahl für ein Inkrement wird im PR unter `## Tickets` festgehalten. Sie kann unabhängig vom übrigen Umfang bearbeitet werden.

## Vorhandenes Format weiterverwenden

Maßgeblich sind [PrMeta](../../../scripts/lib/pr-record.d.mts) und die [Record-Funktionen](../../../scripts/lib/pr-record.mjs). Die versionierte Datei `.minimap/pull-requests/<id>.md` bleibt der PR. Keine zweite Nummernfolge, keine lokale Git-Ausschlussregel.

| Feld in Version 2 | Bedeutung für die Oberfläche |
| --- | --- |
| `id`, `github` | Lokale Identität bleibt beim Verknüpfen erhalten. GitHub-Nummern gelten innerhalb ihres Repositories. |
| `arbeitsstand` | Ein Verweis oder null. Rückliste aus den Records ableiten. Kein zweites manuell gepflegtes Verzeichnis. |
| `branch`, `base`, `worktree` | Quellbranch, Ziel und Hinweis auf die Arbeitskopie. Vor der Verwendung mit dem lokalen Git-Bestand abgleichen. |
| `stage` | ideation, design, refinement, in-development oder in-review. Bei fehlender Stufe „Unbekannt“ anzeigen. |
| `owner`, `claim`, `collaborators`, `blocked_by` | Verantwortung, Mitarbeit und begründete Blocker getrennt darstellen. |

**Vorschlag für die Zuordnung.** Die Arbeitsstand-ID ist ein projektbezogener Verweis. Ein anderer Klon ohne lokal auflösbaren Stand zeigt „Arbeitsstand hier nicht verfügbar“ und behält die ID. Automatische Zuordnung über Pfade, Titel oder Branches ist ausgeschlossen. Eine Änderung zeigt alten und neuen Bezug und braucht Bestätigung. Lokale absolute Pfade und Session-Inhalte gehören nicht in veröffentlichte Beschreibungen.

**Mehrere Arbeitskopien.** Die Übersicht liest auch lokale Records, die nur im jeweiligen PR-Worktree vorliegen. Gleiche IDs erscheinen einmal. Die Fassung im eindeutig zugehörigen Quell-Worktree ist die Arbeitsfassung. Abweichende konkurrierende Bearbeitungen erfordern Klärung. Fehlt die Arbeitskopie, bleibt eine verfügbare Fassung lesbar. Vor dem Entfernen die Sicherung lokaler Records prüfen.

## Anlage und persönliche Ansicht

Erst das Absenden der ersten Nachricht reserviert eine Arbeitsstand-ID, einen freien Branch, einen neuen Haupt-Worktree und eine PR-ID. Der erste Record erhält `stage: ideation`, `github: null` und die Arbeitsstand-ID. Ein Fehler zeigt die bereits angelegten Teile. Wiederholen ergänzt nur Fehlendes. Nach erfolgreicher Verknüpfung öffnet die erste Session. Der Rückweg führt zur Startseite. Bei einem vorhandenen Stand ohne PR entsteht beim bloßen Öffnen kein Draft.

Die Gesamtansicht vereinigt lokale Records mit allen Seiten der GitHub-Liste für alle Zustände. Maßgeblich für den Abgleich ist die explizite Verknüpfung über Repository und PR-Nummer oder GitHub-Node-ID. Ein gleicher Titel oder Branch genügt nicht. GitHub-PRs ohne lokalen Record benötigen zum Lesen weder Worktree noch Import. Ohne Verbindung bleiben lokale Records verfügbar. Ein abgebrochener Abruf zeigt den unvollständigen Stand mit Zeitpunkt.

Favoriten liegen pro Nutzer und Projekt lokal außerhalb der versionierten PR-Datei. Ein lokaler Favorit behält seine ID bei Veröffentlichung. Beim Verknüpfen eines reinen GitHub-Favoriten wird dessen Zuordnung auf die lokale ID übertragen und ein doppelter Stern zusammengeführt.

## Verhalten der Skills in der Oberfläche

| Absicht | Bestehender Ablauf | Ergänzung für den Arbeitsstand |
| --- | --- | --- |
| Anlegen | [start-pr](../../../.claude/skills/start-pr/SKILL.md) | Bei einem neuen Arbeitsstand nur den lokalen Teil ausführen, auch wenn GitHub erreichbar ist. Arbeitsstand und Auswahl übergeben. Passenden freien Branch wiederverwenden oder separaten Worktree anlegen. |
| Fortsetzen | [continue-pr](../../../.claude/skills/continue-pr/SKILL.md) | Ziel-Worktree prüfen, Änderungen durch das Einholen von main ankündigen. Reines Öffnen liest nur. |
| Stufe wechseln | [stage-pr](../../../.claude/skills/stage-pr/SKILL.md) | Eine Stufe je PR, Wechsel in beide Richtungen. Keine gemeinsame Stufe für alle PRs eines Stands. |
| Zusammenarbeiten | claim-pr, release-pr, contribute-to-pr, block-pr | Änderungen gelten nur für den gewählten PR. Ein gemeinsamer Arbeitsstand begründet keine Abhängigkeit. |
| Vorbereiten und prüfen | ready-for-dev-pr, ready-for-feedback-pr, prepare-pr-review, prove-pr-done | Ready- und Done-Regeln des Projekts anzeigen. done bleibt ein Marker neben in-review. |
| Abgleichen | update-pr, sync-prs | Zuordnung, Ticketbezüge und lokale Notizen erhalten. Synchronisationszeit und Fehler ausweisen. |

Diese Namen beschreiben den Workflow dieses Repos. Die App muss die fachlichen Aktionen auch in Projekten ohne installierte Claude-Skills unterscheiden. Die Übergabe des Arbeitsstands bei der Anlage ist Teil des Entwurfs.

## Schutz laufender Arbeit

- Vor Anlage auf vorhandenes Inkrement, belegten Branch und aktive Sessions prüfen. Bei Wiederholung denselben Record verwenden. Wenn die Veröffentlichung scheitert, nur diese erneut anbieten.
- Bei Pause gelten die Regeln des Arbeitsstands für automatische Änderungen. Öffnen eines Details startet weder Session noch Synchronisation mit Schreibwirkung.
- Reviews an Quellcommit und Vergleichsbasis binden. Bei Änderungen alte Nachweise mit ihrem Bezug zeigen und erneute Prüfung anbieten. Ein grüner Check erteilt keine Freigabe.
- Merge, Schließen und Aufräumen sind eigene Schritte. Vor dem Entfernen eines zusätzlichen Worktrees auf lokale Änderungen, laufende Arbeit, abhängige Branches und ungesicherte Daten prüfen. Nie den Haupt-Worktree als Nebenwirkung entfernen.
