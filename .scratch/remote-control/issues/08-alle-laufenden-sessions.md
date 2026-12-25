---
stage: verify
---

# 08: Alle laufenden Sessions auf dem Handy

**What to build:** Die Liste auf dem Handy zeigt jede laufende Session dieses Rechners, nach Projekt gruppiert, auch aus Projekten ohne offenes Fenster.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 1

**Anforderungen:** A1

## Hinweise zum Bau

- Entwurf: `prototype/ausbau/SessionListe.vue`.
- `cli.listAgents()` kennt alle Claude-Sessions des Rechners, `src/main/sessions/activity.ts` gibt sie aber nicht heraus. `overviewsOf` läuft schon über die zuletzt geöffneten Umgebungen. Codex-Sessions außerhalb von Minimap sind nicht erkennbar.

## Abnahmekriterien

- [x] Laufende Sessions aus Projekten ohne offenes Fenster stehen in der Liste und sind nur lesbar.
  - Prüfung: critical · Test: Schreiben, Freigeben und Tasten werden dort abgelehnt · manual
  - Beleg: test · tests/unit/main/remote-control/closed-projects.test.ts („lehnt in einem Chat ohne Fenster ab: %o“, „nimmt für einen Chat ohne Fenster keinen Auftrag an“, „sendet einem Terminal ohne Fenster nichts: %o“) · 19248692c
  - Beleg: test · tests/unit/main/sessions/sessions-elsewhere.test.ts („nennt laufende Sessions geschlossener Projekte, nicht die offener und nicht beendete“) · 19248692c
- [x] Worktree-Sessions stehen bei ihrem Projekt.
  - Prüfung: standard · Test mit geschlossenem Projekt · manual
  - Beleg: test · tests/unit/main/sessions/sessions-elsewhere.test.ts („ordnet einen Worktree seinem Projekt zu, auch ohne Fenster, das ihn beobachtet“) · 19248692c
- [x] Ausgeblendete Sessions von Erweiterungen erscheinen nicht, keine Session doppelt.
  - Prüfung: standard · Test · manual
  - Beleg: test · tests/unit/main/sessions/sessions-elsewhere.test.ts („lässt Sessions der Erweiterungen und die Kennungen nativer Sessions weg und nennt jede nur einmal“) · 19248692c
- [x] Sessions, die auf dich warten, stehen oben.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/session-groups.node.test.ts („stellt oben hin, was dich braucht, und lässt leere Gruppen weg“) · 19248692c

## Comments

- Gebaut in Welle 2 (774db7d2b, 726978f24, 2499e4f1a, 9df6089fb), Prüfung am Ende. Grenze: Eine Claude-Session im Terminal vor ihrer ersten Nachricht fehlt weiter, wie in der App.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847).
