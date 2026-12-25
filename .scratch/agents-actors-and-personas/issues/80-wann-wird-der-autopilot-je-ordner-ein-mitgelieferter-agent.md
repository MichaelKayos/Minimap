# 80: Wann wird der Autopilot je Ordner ein mitgelieferter Agent?

**What to build:** Der Nutzer entscheidet, wann und wie der Autopilot je Ordner in einen mitgelieferten Agenten übergeht und was bis dahin nebeneinander gilt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 39, 151, 176

**Anforderungen:** A20

## Abnahmekriterien

- [x] Die Entscheidung steht nummeriert im Plan: Zeitpunkt, was mit `minimap autopilot <Ordner>` und PR #333 geschieht, und ob beide zugleich in einem Ordner laufen dürfen.
  - Prüfung: review · Entscheidung im Plan · manual
  - Beleg: manuell · E176 im Plan: Der Autopilot je Ordner wird in diesem Umbau kein mitgelieferter Agent (E39 bleibt); `minimap autopilot <Ordner>` und Pull Request #333 bleiben; beide dürfen im selben Ordner zugleich laufen, als Zeilen derselben Liste (E151)
- [x] 81 trägt danach den Status, den die Entscheidung erlaubt.
  - Prüfung: review · Status am Ticket · manual
  - Beleg: manuell · 81 steht auf `ready-for-agent`

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E176); geschlossen nach E112.
