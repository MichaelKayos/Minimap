# 134: Zustand der Oberfläche je Ordner verlässt `settings.json`

**What to build:** Ein Speicher für den Zustand der Oberfläche außerhalb der Einstellungsschicht, fensterprivat (E131). Die zwölf Schlüssel für Zustand je Ordner und der Merker `setupOffered` ziehen aus `settings.json` dorthin.

**Type:** task

**Blocked by:** 120

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 122, 131

**Anforderungen:** A14, A28

Keine der 67 Zeilen: Das sind Schlüssel, die E131 nicht als Einstellung führt. Schlüssel (13): `markdownPositions`, `markdownFolds`, `projectMapView`, `sidebarTabs`, `gitBar`, `nativeCompanions`, `requirementsImport`, `backlogCollapsed`, `sessionTreeCollapsed`, `sessionTreeGrouping`, `studioDesignSystemsCollapsed`, `setupHintDismissed`, `setupOffered`. Beim Schnitt gezählt: 19 Dateien unter `src/` nennen einen dieser Schlüssel. Die 14 Schlüssel je Profil zieht 135 um. Berührt Pull Request #357, Ticket 29 (offenes Schema von `sidebarTabs` und `ribbonOrder`): Wer später baut, übernimmt das Schema des anderen. `ribbonOrder` ist eine Einstellung (120), `sidebarTabs` Zustand.

## Abnahmekriterien

- [ ] `settings.json` hält keinen der 13 Schlüssel aus dem Hinweis mehr, und `settings.list` nennt keinen von ihnen.
  - Prüfung: standard · Test gegen die Liste aus dem Hinweis · manual
- [ ] Der Speicher hält die Werte je Ordner; zwei Ordner sehen einander nicht.
  - Prüfung: standard · Test des Adapters mit zwei Ordnern · manual
- [ ] Ein ungültiger Wert im Speicher fällt auf die Vorgabe; das Fenster startet auch mit einem unlesbaren Speicher.
  - Prüfung: standard · Test mit beschädigter Datei · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual
- [ ] Positionen, Faltungen, Ansichtswahlen und eingeklappte Bereiche stehen nach einem Neustart wie vorher.
  - Prüfung: standard · die betroffenen E2E-Journeys · manual

## Comments
