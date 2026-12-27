# 28: Lebende Dokumentation mit Standvergleich

**What to build:** Modell und gesicherte Beobachtungen liefern interaktive Dokumentation mit Stand, Konfiguration, Quellen und Rückweg. Der Nutzer wechselt zwischen Entwicklung und Release.

**Type:** task

**Plan:** [Entscheidungen D8, D11, D14](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 05, 13, 27

**Status:** ready-for-agent

## Umsetzungsschnitt

Nach Offlineänderung und bei Versionswechsel die bestätigten Quellen erneut lesen. Dokumentation und Export von derselben Projektion ableiten. Unbekannte Zuordnungen bleiben sichtbar. Kein automatisches Ändern der Abnahme.

## Abnahmekriterien

- [ ] Eine Änderung außerhalb der App wird nach dem Wiederöffnen erkannt. Nicht zuordenbare Änderungen bleiben sichtbar. Ein fehlender Release-Bezug ergibt unbekannt.
  - Prüfung: standard · Eine nicht zugeordnete Änderung bleibt im Überblick · studio
- [ ] Verschieben einer Karte lässt fachliche Belege gültig. Ein aktiver Regelwechsel betrifft nur abhängige Schritte. Export enthält dieselben Fassungen wie die Ansicht.
  - Prüfung: standard · Ansicht und Export nennen dieselben Revisionen · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Wiederaufbau nach Offlineänderung und Wechsel zwischen zwei Commits mit lokalem Entwurf · studio

## Comments

#317 · [Coverage und fallow auf 8eb45130d](https://github.com/MichaelKayos/Minimap/actions/runs/51104124840/job/157814201607) meldete weiterhin `ModelEvidence.vue:97 <template>` über dem Grenzwert. Die Gegenüberstellung der Quellen liegt jetzt in EvidenceSources.vue. Der Abruf und das Vormerken bleiben im übergeordneten Bedienablauf.

#317 · [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51101118616/job/157797731825) meldete den Vue-Import in source-baseline.ts, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51101118616/job/157803770247) meldete `ModelEvidence.vue:84 <template>` über dem Grenzwert. Der reaktive Zugang liegt nun beim Produktdokument. Die Zeilenbeschreibung und die Knopfzustände werden vor der Darstellung abgeleitet.

#317 · In 645972aff lässt sich der gelesene Stand der drei Markierungsquellen im Produktmodell vormerken und mit dessen normalem Speichern versionieren. Die Electron-Journey `quellenvergleich.e2e.mjs` prüft eine externe Änderung nach erneutem Öffnen. Projektweite Erfassung, Zuordnung zu Releases und Export bleiben offen.

22.12.2026 · Erneute Prüfung vergleicht die Versionen innerhalb der geöffneten Ansicht. Ein dauerhafter Vergleich über Neustarts, die Zuordnung zu Releases und der Export fehlen noch. [Prüfweg und Grenzen](../research/integration-292.md).

21.12.2026 · Übergabe an den Autopilot. Offlineabgleich und Standvergleich sind prüfbar.
