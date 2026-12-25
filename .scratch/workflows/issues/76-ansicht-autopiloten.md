---
stage: verify
---
# 76: Ansicht „Autopiloten“

**What to build:** Eine Liste zeigt jeden Autopiloten mit Auslöser, Zustand als Wort, laufendem Pull Request und Schalter.

**Type:** task

**Blocked by:** 71, 75

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Vom leeren Zustand ist eine Vorlage mit zwei Klicks eingeschaltet; der Dialog zeigt vorher Bedingungen und Rechte.
  - Prüfung: standard · E2E-Journey · manual
- [x] Zwei Autopiloten laufen unabhängig nebeneinander; ein Schalter ändert nur den eigenen.
  - Prüfung: standard · Komponententest · manual
- [x] Geänderte Fassung oder mehr Rechte schalten aus, bis ein Mensch zustimmt.
  - Prüfung: review · Unit-Test · manual
- [x] Die Ansicht entspricht dem abgenommenen Entwurf.
  - Prüfung: review · Bildvergleich · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

23.12.2026 · Gebaut (63d6123cf bis zu diesem Commit), Prüfung am Ende. Reiter, Dialog, Ereigniswahl mit Labels aus `.minimap/pr-labels.json`, Einschalten und Ausschalten in der laufenden App durchgespielt; E2E-Job 14 mit 5 von 5 Fällen grün. Ein erster Lauf scheiterte bei „Ablauf als Skill speichern“ am Start von Electron (30 s, unter Last), die Wiederholung ohne Last nicht. Offen: Vorlagen kommen mit 77, „Fertig, wenn“ mit 73, „Gleichzeitig“ mit 74; Vergleich mit dem Entwurf bei 1280 und 1030 px am Ende.

25.12.2026 · Fertig zur Prüfung. Bildvergleich: Die Ansicht in der echten App (Fensterbreite 1200 px, im Projekt, mit einem Lauf, der einen Menschen braucht, und einem fremden Anspruch) entspricht dem Entwurf in Aufbau, Reihenfolge und Wörtern. Der leere Zustand mit den Vorlagen ist in der App bei 1030, 780 und 520 px Breite der Ansicht angesehen, der gefüllte Stapel in schmalen Breiten nur im Clickdummy mit denselben Komponenten. Bekannt: In einem großen Projekt dauert das Einschalten einer Vorlage 1 bis gut 2 Minuten. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
