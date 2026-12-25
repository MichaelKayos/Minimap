# 116: Die Dateien des Profils einordnen: Einstellung, Zustand oder Bestand

**What to build:** Der Nutzer ordnet jede Datei und jeden Schlüssel des Profils ein: Einstellung (in die Schicht), Zustand der Oberfläche, Bestand, den der Nutzer schreibt, und was davon Rechte trägt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 88, 101, 131, 132, 133, 134, 135, 136

**Anforderungen:** A14

Ist-Stand: `settings.json` mit `CORE_SETTINGS`, dazu über 15 Dateien wie `interaction-settings.json`, `autopilot.json`, `provider-settings.json`. Überschneidung prüfen mit app-rahmen/50, 75 bis 90 und architecture/147.

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Datei und Schlüssel die Einordnung, die Geltung (`app` oder `folder`) und ob er Rechte trägt.
  - Prüfung: review · Tabelle im Plan mit Entscheidungsnummer · manual
  - Beleg: manuell · Tabelle: [d-profildateien](../../architecture/research/einordnung/d-profildateien.md) (139 Zeilen); entschieden mit E131
- [x] Die Liste aus E88 (`agentApiAccess`, Schalter der MCP-Server, `ollamaMcpServers`, `pluginSwitches`, Entwicklungsmodus, Fernzugriff) ist bestätigt oder ergänzt.
  - Prüfung: review · Zeilen in der Tabelle · manual
  - Beleg: manuell · E132 ergänzt die Liste aus E88; E133 nennt den strengsten Wert
- [x] Für jeden Schlüssel, der in den Projektordner wandern würde (Geltung `folder`), ist entschieden, ob das Team ihn teilen soll.
  - Prüfung: review · Spalte in der Tabelle · manual
  - Beleg: manuell · E135: Was Rechte trägt und Persönliches bekommt das Merkmal „lokal“ und wird nie geteilt

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E131 bis E136); geschlossen nach E112.
