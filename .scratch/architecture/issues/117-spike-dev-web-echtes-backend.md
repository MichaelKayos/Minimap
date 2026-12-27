---
description: "Taugt der Router über Rahmen mit einem WebSocket im Entwicklungsbuild, damit die Oberfläche im Browser gegen den echten Hauptprozess läuft?"
---

# 117: Spike: `dev:web` gegen das echte Backend

**Früher:** `architecture/117`

**What to build:** Probiert auf einem Branch einen WebSocket-Adapter für `ConnectionIpc` nur im Entwicklungsbuild (`127.0.0.1`, zufälliger Port, Prüfung von `Origin` und `Host`, Token in der ersten Nachricht) und misst den Durchsatz von `terminal.data`.

**Type:** research

**Blocked by:** 114

**Status:** needs-triage — ruht, siehe ADR 0024 Q16

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] `npm run dev:web` zeigt Board und Explorer einer echten Umgebung; Einträge mit nur `window` sind verweigert und die Oberfläche zeigt das als Wort.
- [ ] Gemessen: Durchsatz und Verzug von `terminal.data` über den Socket gegen IPC, mit `cat` einer großen Datei in einer Shell; notiert, ob Zusammenlegen und Flusskontrolle reichen.
- [ ] Ergebnis unter `research/kern-und-client/spike-242.md`; der Branch wird nicht gemergt.

## Comments

Terminals sind im Spike nur zum Messen freigeschaltet, hinter einem Schalter des Entwicklungsbuilds.
