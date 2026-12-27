---
stage: verify
---

# 36: M11–M14 · Zusammenspiel prüfen

**What to build:** Anbieter und Studio zusammenführen, soweit für die Chatfunktionen nötig.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Übergabepunkte mit #41 und #36 abgleichen und Grenzen dokumentieren. Keine zweite Registrierung und keine getrennte Studio-Verwaltung.
- [x] Beide Anbieter mit lokalen Daten, Ablehnung, Abbruch, Fensterwechsel und Wiederanlauf prüfen. Paket- und Live-Nachweise kenntlich machen.

## Comments

Der Stand von #41 (ce47649ba) ist in der Historie enthalten. [Abgleich mit #36](https://github.com/MichaelKayos/Minimap/pull/36#issuecomment-7671015394) bei a787205b5. Die spätere Zusammenführung mit #36 hat Konflikte in gemeinsam hinzugefügten Browserdateien. Keine zweite Providerregistrierung und kein separater Browser-Host. Main bei dad4fadd8 in #34 aufgenommen. 94 Tests in Chromium und WebKit bestanden.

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
