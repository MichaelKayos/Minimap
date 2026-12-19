# Native Agenten-Sessions · M15

## Notes

[Plan](specs/m15-plan.md) · [Prüfprotokoll der Welle 0](research/m15/README.md) · [Clickdummy](prototype/m15/README.md)

## Decisions-so-far

- [46](research/m15/46-anbieter.md) · Konto, Session und Agent getrennt prüfen. Terminalstart und Verdichtungsereignis belegen keine Freigabe und keinen manuellen Auftrag.
- [47](research/m15/47-speicher.md) · SQLite für den lokalen Bestand empfohlen. Eine alte Sicherung darf keine Rechte oder gelöschten Stände zurückbringen.
- [48](research/m15/48-projekt.md) · Gemeinsame Projektidentität und konkrete Arbeitskopien getrennt führen. Pfad oder Remote allein reichen nicht.
- [D46](specs/m15-entscheidungen.md) · Arbeitsstände übernimmt die bisherige Worktree-Ansicht. [74](issues/74-worktree-navigation.md) und [75](issues/75-worktree-zuordnung.md) decken Kompatibilität, Zuordnung und Aktionen ab.

- [D47–D54](specs/m15-entscheidungen.md) · Die korrigierten Integrationswege für Worktrees, Sessions und Reviews wurden am 17. Dezember 2026 abschließend visuell abgenommen. [Prüfwege im Clickdummy](prototype/m15/README.md).

## Fog

Welle 1 ist noch nicht freigegeben. Fachlich sind 49 und 52 die nächsten Einstiege. Reale Anbieternachweise, Pakete auf den Zielplattformen, sichere Rücksicherung und konkurrierende Dateischreiber benötigen eigene Prüfungen. Der Projektcheck aus Welle 0 scheiterte am Zeitlimit eines Lint-Tests, der anschließend isoliert mit Standardfrist bestand.
