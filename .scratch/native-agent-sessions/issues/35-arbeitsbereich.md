---
stage: verify
---

# 35: M14 · Begleitflächen beim Arbeiten im Chat offen halten

**What to build:** Im selben Arbeitsbereich chatten, prüfen und Änderungen verfolgen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vorschau, Änderungen, Plan, Team und Terminal über bestehende Ansichten erreichbar machen. Zwischenflächen ohne Verlust des Chatentwurfs wechseln.
- [x] Breite und schmale Felder, Tastatur, Fokus, Wiederöffnung und sichere Rückkehr nach Neustart prüfen. Keine doppelte Bedienung von Sessions oder Gästen.

## Comments

Vorschau, Änderungsprüfung, Team und Plan verwenden die vorhandenen Ansichten. Das Terminal öffnet über die rechte Seitenleiste im Arbeitsordner. Die Einstellung speichert nur die Auswahl der Begleitfläche. Keine Wiederherstellung laufender Freigaben. Übernahme aus der Änderungsprüfung, Fokus, Tastatur, Ein- und Ausblenden sowie Chatentwurf mit 380 und 1240 Pixeln geprüft.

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
