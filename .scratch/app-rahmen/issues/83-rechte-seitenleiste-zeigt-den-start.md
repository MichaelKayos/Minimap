---
stage: verify
---
# 83: Rechte Seitenleiste zeigt den Start einer Session

**What to build:** Startet eine Terminal-Session aus der rechten Seitenleiste, steht dort bis zum ersten Bild des Terminals nicht mehr eine leere Fläche, sondern dieselben Schritte des Aufbaus wie in einem Feld.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Gemeldet vom Nutzer am 18. Dezember 2026: „sehr lange ist die Seitenleiste leer, wenn man darin eine neue Terminal-Session startet“.

## Abnahmekriterien

- [x] Solange der Aufbau des Terminals in der rechten Seitenleiste läuft oder scheiterte, liegen seine Schritte (`StartSteps.vue`) über dem Terminal, wie im Feld; sie blenden aus, sobald das Bild steht. Fehler: „Erneut versuchen“ hängt neu an, Tippen geht vorab in den Puffer.
- [x] Feld und Seitenleiste teilen dieselbe Komponente dafür (`StartOverlay.vue`), keine Kopie.
- [x] Das Terminal bleibt in seiner Stelle eingehängt (`stage`), auch wenn Git oder Notizen die Leiste kurz übernehmen.

## Comments

2026-12-18: Umgesetzt im Branch `worktree-systemmonitor-ribbon` mit systemmonitor/04 (`StartOverlay.vue`, `use-shown-build.ts`, Test in `RightSidebarContent.test.ts`). Prüfstand wie dort; offen sind CI, E2E `--affected` und die Live-Prüfung des Starts aus der Leiste. Die Lücke vor der Kennung der Session (Klick bis `new-session.start` zurück ist) zeigte schon vorher „Startet …“ in der leeren Leiste.

2026-12-19: CI grün auf 4d7d39915 (Lauf 50433103140, `checks.yml`, mit main zusammengeführt): Format, Typen, ESLint, Unit-Tests, fallow, Build und E2E Linux der betroffenen Specs. Davor rot (Lauf 50388633973): `process.platform` im Adapter (jetzt `system` aus `hostParts`) und `leiste-anpassen` zählte 9 statt 10 Knöpfe. Nicht live in der App gesehen; macOS-Wert für belegten RAM nur mit Unit-Test geprüft.
