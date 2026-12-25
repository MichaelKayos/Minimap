# 05: Schnittstelle und ADR für Werkzeuge mit Code

**What to build:** Ein Entwurf legt fest, welche Schnittstelle ein Werkzeug mit Code von Minimap bekommt (Einstieg, Schema, Weg zum Tor), und ein ADR hält die Abweichung von H3 fest.

**Type:** research

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 52, 56, 57, 58, 93, 103, 156, 160

**Anforderungen:** A21, A27

Vorarbeit: agentenwerkzeuge/01 (Spike deklaratives Werkzeug) und 02 (Rechte eines Werkzeugs).

## Abnahmekriterien

- [x] Der Plan beschreibt den Einstieg eines Werkzeugs (Name, Schema, Funktion), die Form des Ordners und den einen Weg zu Minimap durch das Tor.
  - Prüfung: review · Abschnitt „Werkzeuge mit Code“ im Plan · manual
  - Beleg: manuell · Abschnitt „Werkzeuge mit Code“ im Plan, mit der Schnittstelle aus E156
- [x] Ein ADR unter `docs/adr/` nennt die Abweichung von H3 („aus Projektdateien wird kein Code ausgeführt“), ihren Grund und ihre Grenzen: Der eigene Prozess schützt vor Abstürzen, nicht vor böswilligem Code.
  - Prüfung: review · ADR mit Status „vorgeschlagen“; Regeltest der ADR-Nummern · manual
  - Beleg: manuell · ADR `0056` unter `docs/adr/`, Abschnitte „Entscheidung“ und „Grenze“
- [x] Der Nutzer hat den ADR angenommen.
  - Prüfung: review · Status im ADR · manual
  - Beleg: manuell · E160 im Plan; der ADR trägt „Angenommen“

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E156 und E160); geschlossen nach E112.
