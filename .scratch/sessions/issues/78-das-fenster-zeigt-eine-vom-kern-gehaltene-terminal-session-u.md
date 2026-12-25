# 78: Das Fenster zeigt eine vom Kern gehaltene Terminal-Session und hängt sich an

**What to build:** Ein Fenster, das eine Umgebung öffnet, zeigt deren direkte Terminal-Sessions, die der Kern ohne Fenster hält, und öffnet sie ohne Neustart; die Rückfragen beim Schließen zählen sie richtig.

**Type:** task

**Blocked by:** 77

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 75, 117

**Anforderungen:** A8, A24

Zweiter Teil von 77: dort die Regeln und der Kern, hier Renderer und Rückfragen. Betroffene Stellen: die Stores der Terminals und der Session-Liste unter `src/renderer/src/`, `src/main/quit/quit-question.ts`, `running-shells.ts`.

## Abnahmekriterien

- [ ] Ein neu geöffnetes Fenster zeigt eine vom Kern gehaltene direkte Terminal-Session (77) in der Liste als laufend, mit dem Zustand als Wort. Öffnen hängt ihr Terminal an: erst die gehaltene Ausgabe, dann die laufende; kein zweiter Prozess startet.
  - Prüfung: standard · Komponententest des Stores; E2E: Fenster schließen, neu öffnen, Ausgabe da (die betroffenen E2E-Journeys) · manual
- [ ] Zeigt schon ein anderes Fenster die Session, verhält sich das zweite wie bei jeder Session, die ein anderes Fenster zeigt (`nextAccess`): Es schreibt nicht mit.
  - Prüfung: critical · Test mit zwei Fenstern · manual
- [ ] Die Rückfrage beim Schließen eines Fensters zählt eine direkte Terminal-Session nicht mehr als Programm, das endet; die Rückfrage beim Beenden der App nennt sie weiter.
  - Prüfung: review · Tests unter `tests/unit/main/quit/`; Live-Prüfung nach `docs/howto/live-pruefung.md` · manual
- [ ] Schließt der Nutzer das Terminal der Session im Fenster, endet sie wie heute, mit derselben Rückfrage. Texte kommen aus dem Katalog `src/shared/i18n/`, ohne erklärenden Satz.
  - Prüfung: standard · Bestehende Tests des Schließens laufen; Texte im Diff · manual

## Comments
