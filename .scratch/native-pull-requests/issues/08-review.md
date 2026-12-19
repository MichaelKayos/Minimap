# 08: Diskussion und Freigabe an den Prüfstand binden

**What to build:** Allgemeine und zeilenbezogene Diskussionen, Antworten und menschliche Entscheidungen speichern.

**Type:** task

**Blocked by:** 07

**Status:** needs-triage

## Abnahmekriterien

- [ ] Eine Zeilennotiz bleibt nach einer Verschiebung am ursprünglichen Diff auffindbar. Blockierende Diskussionen können beantwortet und erledigt werden.
- [ ] Ein neuer Quellcommit entwertet die Freigabe. Eine geänderte Zielspitze verlangt eine erneute Integrationsprüfung.
- [ ] Ein Agent kann Befunde melden. Ein geändertes Statusfeld allein autorisiert keinen Merge.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
