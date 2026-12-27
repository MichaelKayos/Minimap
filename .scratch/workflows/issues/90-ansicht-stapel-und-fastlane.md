---
stage: verify
---

# 90: Stapel, Anspruch und Fastlane in der Ansicht

**What to build:** Der Reiter „Autopiloten“ zeigt, was der Rechner beansprucht hat, was wartet und was für eine Fastlane ruht.

**Type:** task

**Blocked by:** 86, 88, 89

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Der Clickdummy ist vom Nutzer angenommen.
  - Prüfung: review · Nutzer · manual
- [x] Der Stapel zeigt je Pull Request Reihenfolge, Stand als Wort und Fastlane.
  - Prüfung: standard · Unit-Test · manual
- [x] Angehaltene Läufe stehen als „angehalten“ da, mit dem Pull Request, auf den sie warten.
  - Prüfung: standard · Unit-Test · manual
- [x] Fremde Ansprüche nennen den Rechner und lassen sich nach Rückfrage freigeben.
  - Prüfung: standard · Unit-Test · manual
- [x] Die Fastlane lässt sich hier aufheben.
  - Prüfung: standard · Unit-Test · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

24.12.2026 · Der Nutzer hat den [Clickdummy](../prototype/autopiloten/README.md) angenommen (Zustände `#stapel` und `#fastlane`). Die Entwürfe `StapelListe.vue` und die Zeile „angehalten“ ziehen nach `src/` um.

25.12.2026 · Umgesetzt auf `pr-333/workflows-84`. Der Stapel steht in der Ansicht „Autopiloten“ (`src/renderer/src/components/pull-requests/PrStack.vue`, Slot `autopilotStack` der Erweiterung Pull Requests). Abweichungen vom Clickdummy: Zeilen anderer Ordner nennen ihn und sind nur zu lesen; Features mit Fastlane stehen mit im Stapel; „Freigeben“ steht nur an beanspruchten Pull Requests; ein beanspruchter ohne Lauf „wartet“ und nennt den letzten. Offen: Titel fehlen bei Pull Requests, die die Liste des Ordners nicht kennt; ein neuer Name des Rechners ändert bestehende Ansprüche nicht. In der echten App mit GitHub und zwei Rechnern ist es noch nicht geprüft.

25.12.2026 · Fertig zur Prüfung. Umgesetzt in `src/renderer/src/components/pull-requests/PrStack.vue` und den Nachbarn. In der echten App gesehen: Stapel, „braucht dich“, fremder Anspruch; als Text ausgelesen: „läuft“, der neue Name des Rechners, die Rückfrage und der Stand nach der Freigabe. Dabei gefunden: Der Schalter der Fastlane brauchte bei 63 Worktrees und stark ausgelastetem Rechner über drei Minuten (Setzen). Seit `f01426098` liest er die Datensätze der Worktrees nicht mehr; Aufheben dauerte danach sieben Sekunden, bei weniger Last. „angehalten“ ist nur im Test und im Clickdummy zu sehen gewesen. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
