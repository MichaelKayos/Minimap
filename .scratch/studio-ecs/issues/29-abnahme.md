# 29: Methoden und Abnahmen versionieren

**What to build:** Die produktiven Abnahmekennungen und Kopien aus dem Studio an das ECS anbinden. Die Grundlagen aus PR #163 bleiben beim Studio-Methoden-Bereich.

**Type:** task

**Plan:** [Entscheidungen D5, D13, D14, D17](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 04, 24, 25, 28

**Status:** needs-info

## Umsetzungsschnitt

Ausschließlich die vorhandene, produktive Abnahme-ID aus dem Studio-Methoden-Bereich auf ECS-Verweise abbilden. Die zugehörigen Artefaktstände, Kriterien und Berechtigungen dort lesen. Weder den Deliverable-Typ noch einen eigenen Abnahmespeicher implementieren. Vor Freigabe den tatsächlichen Vorgänger anstelle des bloßen Entwurfs aus #163 prüfen und verknüpfen.

## Abnahmekriterien

- [ ] Eine zweite Abnahme lässt die erste weiterhin vom früheren Ticket aus öffnen. Ein neuer Entwurf ersetzt keine bestehende Zusage.
  - Prüfung: critical · Das frühere Ticket öffnet weiterhin A1 · studio
- [ ] Nur die berechtigte Person nimmt ab. Bei fehlenden Quellen nennt die Vorschau alle betroffenen Kriterien vor der Bestätigung.
  - Prüfung: critical · Die gesperrte Quelle wird vor Bestätigung angezeigt · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Zwei Abnahmen desselben Deliverables und nachträglich veränderte Quelldatei · studio

## Comments

21.12.2026 · Zurückgestellt. Nur ECS-Anbindung. Produktive Deliverables und Abnahmekopien aus #163 fehlen. Vor Freigabe den Implementierungsauftrag binden.
