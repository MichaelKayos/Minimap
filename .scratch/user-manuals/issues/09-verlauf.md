---
stage: build
---

# 09: Aus dem Handbuch zur Arbeit zurückkehren

**What to build:** Ein Handbuchbesuch nutzt den bestehenden Fensterverlauf und bleibt auch ohne geöffnete Umgebung erreichbar.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Ausgangslage

Anknüpfungspunkte sind `frame/view-history.ts`, `stores/view-history.ts`, `composables/use-view-history.ts` und `components/start/StartPage.vue`. Der Clickdummy simuliert den Verlauf.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Vom Ribbon aus entsteht genau ein Verlaufseintrag. Artikelwechsel, Suchsprünge und Gliederung erzeugen keine weiteren Einträge. Zurück und Vor funktionieren über Titelzeile und vorhandene Tastenkürzel.
- [ ] Zurück stellt dieselbe Anordnung, aktives Feld, Auswahl, Fokus, Scrollposition und Seitenleisten wieder her. Laufende Sessions bleiben verbunden, ungespeicherte Eingaben erhalten.
- [ ] Vor öffnet den zuletzt gelesenen Artikel des Besuchs. Der Verlauf anderer Fenster bleibt unverändert.
- [ ] Auch vom Startfenster ohne Projekt aus lässt sich das Handbuch öffnen und wieder verlassen, ohne einen Ordner zu wählen. Der Einstieg dort nutzt einen beschrifteten Handbuch-Link.
- [ ] Verlaufstests prüfen einen einzelnen Besuch, die Rückkehr zur geteilten Ansicht und den Einstieg ohne Umgebung. Die produktive Lösung verwendet keine DOM-Eingriffe in die Titelzeile des Clickdummys.

## Comments

- f2cf34c47, gebaut in Welle 4, Prüfung am Ende.
