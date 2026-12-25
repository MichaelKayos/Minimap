---
stage: verify
---

# 11: Vom Handy in neuem Chat fortsetzen

**What to build:** Aus der Leseansicht auf dem Handy beginnt ein nativer Chat mit Teilen der externen Session.

**Type:** task

**Blocked by:** 07, 09, 10

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 2, 3, 4

**Anforderungen:** A3, A4

## Hinweise zum Bau

- Zusammenstellung aus 07, Startweg aus 10.

## Abnahmekriterien

- [x] „In neuem Chat fortsetzen“ öffnet das Startformular mit den Teilen der Session; danach steht man im neuen Chat.
  - Prüfung: standard · Test und Klickablauf bei 390 px · studio
  - Beleg: test · tests/e2e/jobs/18-vom-handy-weiterarbeiten/fremde-session-fortsetzen.e2e.mjs („Der neue Chat bekommt am Rechner Auftrag und Zitat, die Vorlage bleibt unberührt“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/ContinueChat.test.ts („schickt nur Kennung und Teile und öffnet danach den neuen Chat“) · 19248692c
- [x] Läuft die Vorlage, ist ein neuer Worktree vorgewählt; sie selbst bleibt unberührt.
  - Prüfung: critical · Test: kein Aufruf an die Vorlage · manual
  - Beleg: test · tests/unit/main/remote-control/continuation.test.ts („lässt die Vorlage unberührt: Sie wird gelesen, sonst geschieht an ihr nichts“, „beginnt neben einer freien Vorlage nur in einem neuen Worktree; ihren Ordner belegt sie selbst“) · 19248692c
- [x] Ohne das Recht „Sessions starten“ und bei geschlossenem Projekt fehlt der Knopf, und der Rechner lehnt ab.
  - Prüfung: critical · Test der Route · manual
  - Beleg: test · tests/unit/renderer/src/phone/ContinueChat.test.ts („fehlt ohne das Recht und bei geschlossenem Projekt“) · 19248692c
  - Beleg: test · tests/unit/main/remote-control/continuation.test.ts („ohne das Recht, auch wenn es während des Lesens endet“, „bei geschlossenem Projekt der Vorlage, auch aus einem anderen offenen Projekt“) · 19248692c

## Comments

- Gebaut in Welle 5 (4643686ce, 7057015a0, 51b39f68e, f8bf9f8b9), Prüfung am Ende. Von Hand offen: ein echter Start aus einer externen Session in der App.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Der E2E-Ablauf nutzt einen Ersatz-Anbieter und ein Projekt ohne Git; der neue Worktree ist durch Unit-Tests belegt.
