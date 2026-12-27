---
stage: verify
---

# 34: M13 · Agenten im Studio-Prüftab arbeiten lassen

**What to build:** Einem Agenten die ausdrücklich freigegebene Vorschau zum Prüfen überlassen und die Kontrolle zurückholen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Bestehenden Studio-Host, Prüfschritte, Herkunft und Tabbindung verwenden. Lesen, Navigieren, Interaktion, Aufnahme und Erwartungen an die Freigabe binden.
- [x] Prüfungen im Chat für beide Anbieter ermöglichen, laufende Schritte und Belege anzeigen. Widerruf, Dokumentwechsel und falsche Session prüfen.

## Comments

Mit lokalen Testdaten für beide Anbieter und den IPC-Verträgen geprüft. Der Benutzer startet die auf acht Leseaufträge begrenzte Prüfung mit einem Ziel. Freigaben gelten 15 Minuten und werden bei Widerruf, Fensterverlust und Wechsel der Vorschau ungültig. Im echten Electron-Gast wurden Klick, Texteingabe, verweigerte Passworteingabe, Scrollen, Größe mit Scrollleiste und PNG geprüft. HTTP-Diagnose und Wiederholung mit simulierten Ereignissen geprüft. Für die visuelle Gegenüberstellung können zwei Aufnahmen in derselben Prüfung an das Modell gehen.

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
