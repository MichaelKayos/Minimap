# 69: Terminals und native Sessions melden an das Register

**What to build:** Jede Terminal-Session, jede Shell und jede native Session, die Minimap startet, hat genau einen Eintrag im Register, und die Oberfläche liest ihre Zeilen daraus.

**Type:** task

**Blocked by:** 68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 7, 75

**Anforderungen:** A8, A9

## Abnahmekriterien

- [ ] Start und Ende jeder Session, die Minimap startet, erscheinen als Eintrag; ein Ende trägt einen Grund aus einer geschlossenen Menge.
  - Prüfung: standard · Test je Art mit Fakes der Backends · manual
- [ ] Lebenszyklus, Aktivität und Schreiber sind getrennte Felder. „Nicht feststellbar“ ist `unknown` oder `unreconciled`, nie „beendet“.
  - Prüfung: standard · Test: Abfrage des Anbieters scheitert, der Eintrag bleibt · manual
- [ ] Die Zeile `Session` der Oberfläche (`src/shared/session.ts`) entsteht aus dem Eintrag; die bestehenden E2E der Session-Liste laufen.
  - Prüfung: review · die betroffenen E2E-Journeys · manual
- [ ] Das Register greift nicht in ein Terminal ein: keine Eingabe, keine Änderung der Größe (A8).
  - Prüfung: critical · Test: kein Schreiben in die PTY durch das Register · manual

## Comments
