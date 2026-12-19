---
stage: verify
---

# 69: M15 · Optionalen lokalen MCP-Zugang begrenzen

**What to build:** Terminal-Agenten mit überprüfbarer Identität ausdrücklich an den gemeinsamen Dienst anbinden.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ohne Aktivierung kein Zugriff und keine Änderung externer Konfiguration. Unklare Identität führt zur kontrollierten Textübergabe.
- [x] Zweites Terminal erbt keine Bindung. Nach Widerruf scheitert der nächste Zugriff auch auf feste und historische Fassungen.
- [x] Native Werkzeuge und MCP liefern bei gleichen Rechten identische zulässige Ergebnisse für Listen, Lesen, Historie, Vorschläge und Konflikte. Kein direkter Speicherzugriff.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D18, D19, D25, D28, D29](../specs/m15-entscheidungen.md) · Dachkriterien 39.47, 39.48

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 10 (e30da1453 bis daab5a767, Merges des Feature-Branchs 4c84a2c95, 66fa15613 und mit 71, Merge 8fc2f9365), Prüfung am Ende. Aktivierung je Terminal-Session mit Einmal-Token; Startweg nach Studio-Muster (`--mcp-config`, kein strict, keine Änderung an Claude-Konfigurationen); laufende Session ohne Start mit Zugang zeigt „Erst mit neuem Start“. Werkzeuge aus 66 hier verdrahtet, Grenzverstoß aus 66 behoben. Verwaiste `mcp:`-Freigaben beim ersten Kontakt je Ordner widerrufen. Nur Claude-Terminals; paketierte Builds ohne MCP-Zugang.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Arbeitsstand-Zugang nur, wenn der MCP-Prozess startet, `work-context-mcp.available`, `NewSessionWorkContexts.test.ts`), 7edf7e853 (Textweg „Als Text kopieren“ ohne verbundenes MCP, `WorkContextMcp.test.ts`; neue Freigabe nach Widerruf; ein Schreibziel je Session auch über MCP), 1266df31d (MCP-Server ohne Casts). Alle Kriterien belegt. Grenzen: nur Claude-Terminals; im Paket kein MCP-Zugang (Fuse `runAsNode`). Von Hand: Ursprungsprüfung über `ppid` mit echtem `claude --bg` je Plattform, Ende der Bindung mit der Session. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Merge mit main (95d482958): Der MCP-Server startet jetzt über den Startschalter der App (`--minimap-mcp-server=work-contexts`) statt mit `ELECTRON_RUN_AS_NODE`. Damit steht der Zugang auch im Paket bereit; die Grenze „im Paket kein MCP-Zugang“ entfällt. Im Paket noch nicht ausprobiert, von Hand prüfen. Neu: Eine Session, die eine Erweiterung baut, bekommt wie das Studio keinen Arbeitsstand-Zugang.
