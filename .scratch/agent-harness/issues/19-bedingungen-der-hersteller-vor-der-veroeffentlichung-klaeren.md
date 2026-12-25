# 19: Bedingungen der Hersteller vor der Veröffentlichung klären

**What to build:** Der Nutzer klärt, ob Minimap `claude -p` und `codex app-server` als Agent-Backend in einem Produkt Dritter anbieten darf, bevor Harness und Agent-Runtime veröffentlicht werden.

**Type:** research

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 25, 81

**Anforderungen:** A7

## Abnahmekriterien

- [x] Für beide Hersteller steht im Plan, was gilt, mit Quelle und Datum.
  - Prüfung: review · Abschnitt „Bedingungen der Hersteller“ im Plan · manual
  - Beleg: manuell · Abschnitt „Bedingungen der Hersteller“ im [Plan](../../architecture/specs/zielarchitektur.md#bedingungen-der-hersteller), Quellen in `.scratch/architecture/research/einordnung/h-herstellerbedingungen.md` (Abruf 2026-12-24, nicht am Original gegengelesen)
- [x] Deckt ein Weg Minimap nicht, steht die Folge als Entscheidung im Plan; der Weg über API-Schlüssel ist der Ausweg (E81).
  - Prüfung: review · Entscheidung mit Nummer · manual
  - Beleg: manuell · E142 im Plan (Nutzer am 2026-12-24: keine Genehmigung nötig, alles lokal beim Nutzer)

## Comments

- 2026-12-24: Recherche durch einen Subagenten, Entscheidung des Nutzers als E142; geschlossen nach E112.
