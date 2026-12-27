# 59: Nachweise bei fachlichen Änderungen gezielt entwerten

**What to build:** Vergleiche die Herkunft der Prüfergebnisse mit dem aktuellen Stand. Zeige den Grund für erneute Prüfung mit Quelle und Revision.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 28, 58

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Eine fachliche Änderung markiert nur die betroffenen Nachweise zur erneuten Prüfung.
  - Prüfung: critical · Ein geänderter Parameter entwertet den zugehörigen Testlauf · studio
- [ ] Ein reiner Layoutwechsel lässt alle Ergebnisse gültig. Ein fehlender Testlauf ist unbekannt.
  - Prüfung: critical · Das Verschieben einer Karte lässt den Nachweis gültig · studio
- [ ] Nach Wiederöffnen und nach externen Änderungen stimmen Karte, Detail und Export bei derselben Revision überein.
  - Prüfung: review · Editor und Export zeigen dieselben Versionskennungen nach Neustart · studio

## Comments

#317 · [Coverage und fallow auf 8eb45130d](https://github.com/MichaelKayos/Minimap/actions/runs/51104124840/job/157814201607) meldete weiterhin `ModelEvidence.vue:97 <template>` über dem Grenzwert. Die Gegenüberstellung der Quellen liegt jetzt in EvidenceSources.vue. Der Abruf und das Vormerken bleiben im übergeordneten Bedienablauf.

#317 · [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51101118616/job/157797731825) meldete den Vue-Import in source-baseline.ts, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51101118616/job/157803770247) meldete `ModelEvidence.vue:84 <template>` über dem Grenzwert. Der reaktive Zugang liegt nun beim Produktdokument. Die Zeilenbeschreibung und die Knopfzustände werden vor der Darstellung abgeleitet.

#317 · Die Vergleichsfassung `local:markingSources` aus 645972aff unterscheidet geänderten Regelcode, Test und Anforderung. Die Ansicht zeigt die vorige Versionskennung und den nächsten Prüfschritt. Fehlende Quellen bleiben unbekannt. Das ist keine Entwertung eines echten Prüflaufs. Dessen Verknüpfung mit der fachlichen Fassung und der gemeinsame Export stehen aus.

#317 · [66](66-spurvergleich.md) prüft denselben Eingabestand lokal. Eine gleiche Entscheidung bestätigt weder die Aktualität der Quelle noch eine Abnahme. Für Karte, Detail und Export bleiben 28 und 58 erforderlich.

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
