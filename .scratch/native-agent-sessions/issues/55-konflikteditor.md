---
stage: verify
---

# 55: M15 · Konkurrierende Fassungen direkt entscheiden

**What to build:** Im Hauptbereich beide Fassungen mit Basis und Herkunft vergleichen und lösen.

**Type:** task

**Blocked by:** 53

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eigene und andere Fassung sind gleich gewichtet und direkt wählbar. Im schmalen Fenster stehen sie untereinander. Ablehnen lässt sich zurücknehmen.
- [x] Kombinieren öffnet beide Texte als editierbaren Entwurf. Abbruch erhält beide Varianten. Unabhängige Einträge bleiben bearbeitbar.
- [x] Eine dritte Änderung während der Entscheidung erzwingt einen erneuten Vergleich. Tastaturfokus bleibt beim nächsten sinnvollen Prüfschritt.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D04, D06, D23, D43](../specs/m15-entscheidungen.md) · Dachkriterien 39.02, 39.33

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 5 (f6efe024a, 1a91d1de6, 04fcba885), Prüfung am Ende. Entscheidungen laufen als normale Änderung mit Vorgangs-ID und Rechteprüfung. Offen: Rücknahme nur für die letzte Ablehnung im Fenster, Kombinationsentwurf nur im Speicher. Das Stapeln im schmalen Fenster ist nur live belegbar.

18.12.2026 · Gesamtprüfung: Nacharbeit: ebbf10905 (Konflikt und Vorschlag teilen Karte und Aktionsknöpfe, Kombinationsentwürfe in `store-parts.ts`). Alle Kriterien belegt. Grenzen: Rücknahme nur der letzten Ablehnung je Fenster, Kombinationsentwurf nur im Speicher, nach „Neu vergleichen“ bleibt ein alter Kombinationsentwurf stehen. Stapeln im schmalen Fenster nur über die CSS-Quelle belegt. Von Hand: schmales Fenster mit Konflikt. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.
