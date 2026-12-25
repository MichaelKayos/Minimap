# 74: Schema des Agenten-Ordners `.minimap/agents/<id>/`

**What to build:** Der Nutzer legt fest, welche Dateien im Ordner eines Agenten liegen, welche versioniert und welche lokal sind und was die Aktivierung deckt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 36, 48, 89, 154

**Anforderungen:** A16

Vorarbeit: [Minimap-Agenten M1 bis M11](../specs/minimap-agenten.md) und Ticket 69 (Grilling).

## Abnahmekriterien

- [x] Der Plan nennt die Dateien des Ordners mit Format (Profil, Baum, Gedächtnis, Werkzeuge) und die lokalen Teile (Journal, `work/`), die Git ausnimmt.
  - Prüfung: review · Abschnitt im Plan mit Entscheidungsnummer · manual
  - Beleg: manuell · E154 im Plan
- [x] Der Plan nennt, über welche Dateien der Hash der Aktivierung läuft (E89: Profil, Baum, Werkzeugliste).
  - Prüfung: review · Abschnitt im Plan · manual
  - Beleg: manuell · E154: `profile.md`, `tree.json` und die Liste der Werkzeugnamen
- [x] Die Formen `.minimap/agents/<id>.md` und `.minimap/agents/<id>/profile.md` sind beide beschrieben (E48).
  - Prüfung: review · Abschnitt im Plan · manual
  - Beleg: manuell · E154 nennt beide Formen und den Fall „doppelt“

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E154); geschlossen nach E112.
