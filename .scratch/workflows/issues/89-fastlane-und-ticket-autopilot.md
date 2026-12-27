---
stage: verify
---

# 89: Fastlane und Ticket-Autopilot

**What to build:** Der Ticket-Autopilot hält für eine Fastlane an und arbeitet ein Feature der Fastlane zuerst ab.

**Type:** task

**Blocked by:** 84, 87

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Eine angehaltene Session eines Tickets gilt nicht als hängengeblieben und läuft danach weiter.
  - Prüfung: review · Unit-Test · manual
- [x] Tickets eines Features der Fastlane kommen zuerst; solange eines davon in Arbeit ist, ruht die übrige Arbeit.
  - Prüfung: review · Unit-Test · manual
- [x] Stehen alle Tickets des Features in der Prüfspalte, geht sie weiter; ebenso, wenn keines mehr ohne Menschen weiterkommt.
  - Prüfung: review · Unit-Test · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

25.12.2026 · Umgesetzt in `src/main/autopilot/` (`ticket-halt.ts`, `ticket-lanes.ts`, `lane-starts.ts`) und `src/main/workflows/fastlane/tickets.ts`, geprüft nur mit Attrappen; der echte Durchlauf steht aus. Entscheidungen:

- **Jede Seite hält ihre eigenen Sessions an.** Die Fastlane beantwortet nur, was dran ist und was ruht (`src/main/ports/ticket-lane.ts`). Beenden und Wecken teilen sich beide (`src/main/ports/halt-sessions.ts`); ein Ticket wird kein Lauf eines Workflows.
- **Der Halt steht am Lauf des Verlaufs**, vor jedem Schritt geschrieben. Endet die App beim Beenden, holt die nächste Lesung es nach; endet sie beim Wecken, weckt Minimap nie ein zweites Mal.
- **Autopilot ausgeschaltet:** Angehaltenes geht danach trotzdem weiter, denn Ausschalten beendet auch sonst keine Arbeit.
- **Umgebung zu:** Angehaltenes ruht, bis sie wieder offen ist.
- **Selbst geöffnet:** Die Session gehört dem Nutzer, Minimap hält sie nie wieder an und weckt sie nicht.
- **„Erneut starten“** ist ein Klick des Nutzers: Diese Läufe hält nichts an, für ihre eigene Fastlane zählen sie.
- **Limit oder Konto:** Solange der Ticket-Autopilot darauf wartet, bleibt Angehaltenes liegen.
- **Ende:** Kann an der Fastlane noch ein Ticket starten, gilt die Lücke von 30 Minuten, auch wenn ein anderes auf einen Menschen wartet; sonst die zwei Minuten aus 88.
- **Plätze:** Für ein Ticket der Fastlane zählt nur Arbeit an ihr. Kurz darüber hinaus arbeiten Sessions, bis die übrigen beendet sind.
- **Lücken:** `minimap autopilot` kennt keine Fastlane. Einen Pull Request mit Fastlane erkennt der Ticket-Autopilot nur, wenn Minimap GitHub für die Umgebung liest. Das Wort am Lauf bleibt während des Halts „läuft“, bis [90](90-ansicht-stapel-und-fastlane.md) ihn zeigt.

25.12.2026 · Fertig zur Prüfung. Belegt in `tests/unit/main/autopilot/` und `tests/unit/main/app/ticket-fastlane.test.ts`. Mit echten Sessions nicht gelaufen. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
