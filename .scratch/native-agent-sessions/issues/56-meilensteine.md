---
stage: verify
---

# 56: M15 · Versionen vergleichen und wiederherstellen

**What to build:** Historie, benannte Meilensteine und selektive Wiederherstellung bereitstellen.

**Type:** task

**Blocked by:** 55

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Zwei beliebige Fassungen samt Urheber und Zeitpunkt vergleichen. Einen Meilenstein nach weiteren Änderungen und Neustart wiederfinden.
- [x] Nur Tests aus V3 über V4 wiederherstellen. V5 behält alle anderen Inhalte von V4. Gesamtwiederherstellung erzeugt ebenfalls eine neue Fassung.
- [x] Aktuelle Freigaben gelten bei Vergleich und Wiederherstellung. Gleichzeitig geänderte Einträge durchlaufen die Konfliktprüfung.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D13, D25](../specs/m15-entscheidungen.md) · Dachkriterien 39.30, 39.31

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 6 (81acda016, 88ba69bc2, 0aae36246), Prüfung am Ende. Wiederherstellen läuft als normale Änderung mit Basis und Vorgangs-ID. In der Route ist es dem Nutzer vorbehalten. Klickweg und Neustart der App sind nur per E2E belegbar.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Vergleich zeigt heute private Abschnitte nur als „Privat“, S-37), 3f24f64d6 (Versionen als eigener Reiter). Alle Kriterien belegt. Grenze: Wiederherstellen und „Meilenstein benennen“ bleiben in abgeschlossenen Ständen klickbar; der Bestand lehnt Wiederherstellen ab, Benennen nicht. Von Hand: Meilenstein nach App-Neustart über den Klickweg. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.
