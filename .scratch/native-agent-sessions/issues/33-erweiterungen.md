---
stage: verify
---

# 33: M12 · Erweiterungen bewusst im Chat einsetzen

**What to build:** Bestehende Konfigurationen für Codex und Claude lesen und freigegebene Werkzeuge im richtigen Arbeitsordner nutzen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Server, Plugins, Skills und Projektanweisungen mit Herkunft und nutzbarem Umfang darstellen. Auswahl und Aktualität vor Verwendung prüfen.
- [x] MCP-Werkzeuge nur nach Freigabe aufrufen, Fehler und Ergebnisse sichtbar machen. Anbieterdateien und Zugangsdaten unverändert lassen.

## Comments

Mit beiden Chatoberflächen sowie lokalen stdio- und HTTP/SSE-Testservern geprüft. Die Auswahl von Projektanweisungen und Skills prüft die Fassung beim Senden. Für MCP sind die Freigabe zum Start und die einmalige Freigabe des konkreten Aufrufs getrennt. Der Agent kann Parameter vorschlagen. Das Ergebnis wird nur auf Wunsch in den Entwurf übernommen. Authentifizierte und entfernte Server sowie weitergehende Plugins bleiben bei der Original-CLI.

[Bedienung und Grenzen](../specs/laufzeiten-und-arbeitsbereich.md). Keine neue Abnahme mit echtem Abonnement oder installiertem Paket.

Erster Lauf von `npm run check` im Schritt `npm run lint` angehalten. Der Adapter verwendet jetzt die vorhandene Plattformangabe.

```text
src/main/adapters/extensions/resolve.ts
75:16  error  'process.platform' is restricted from being used. process.platform steht nur in src/main/adapters/platform/index.ts. Sonst gilt platform.id bzw. api.host  no-restricted-properties
```

Zweiter Lauf von `npm run check` mit 10 640 bestandenen und 40 übersprungenen Tests. Nach dem Build beanstandete die Qualitätsprüfung die unzureichende Abdeckung der Terminalaktion.

```text
> fallow health
src/renderer/src/stores/right-sidebar.ts:97 createChatShell
1 Funktionen über einer Schwelle, Deckel 0
```

Der zusätzliche Test prüft die tatsächliche Wahl des Ordners über die Stores für Seitenleiste und Shells. Alle neun Tests in `shells.worktree.test.ts` bestanden.

Abschließend bestanden `npm run check` (10 641 Tests bestanden, 40 übersprungen) und `npm run quality:change -- --base ed4e2806a`. Der Bericht enthält unverbindliche CSS-Hinweise. Keine blockierenden Befunde.
