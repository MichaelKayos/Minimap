# 07: Session und zentrale Übersicht verbinden

**What to build:** Baue den Ribbon-Eintrag Entscheidungen und die durchsuchbare Liste mit Status-, Zeit- und Sessionfilter. Prüfe Zähler und Fokus an Testdaten für alle drei Zwecke.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q79, Q7–9, Q11, Q51–52, Q59–60, Q81](../specs/entscheidungen.md) · [Auftrag 07](../specs/uebergabe.md#auftrag-07) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Ribbon zählt offene Entscheidungen ohne Informationen. Liste filtert nach Zeit, Session und Status und durchsucht Titel. Favoriten lassen sich lösen.
- [ ] Aktive Session ohne Eingabe öffnet die Seite. Hintergrund, Texteingabe und andere Statusgründe bleiben ungestört.
- [ ] Quiz und Bericht öffnen aus der Liste und der richtigen Session. Nur eine ausdrücklich verknüpfte offene Entscheidung erhöht den Zähler, auch bei mehreren Ansichten.
- [ ] Die Übersicht zeigt nur eine Liste. „Komponenten“ bleibt unten im Sidepanel. Ein Wechsel zwischen Liste und Testseite bewahrt Entwurf und Rücksprung.
- [ ] Ein Tastaturtest öffnet die nächste ausstehende Entscheidung. Bei Texteingabe oder Eingabekomposition bleibt das Kürzel inaktiv. Eine neu eintreffende Seite stiehlt keinen Fokus.
- [ ] Die UI-Kataloge und Komponententests verwenden Entscheidungen / Decisions und Komponenten / Components. Der technische Bereichsname bleibt unverändert.

## Comments
