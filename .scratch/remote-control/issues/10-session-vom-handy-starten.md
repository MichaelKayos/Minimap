---
stage: verify
---

# 10: Native Session vom Handy starten

**What to build:** Mit dem Recht „Sessions starten“ beginnt das Handy eine native Session in einem offenen Projekt, bedient sie und unterbricht sie.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 3, 4

**Anforderungen:** A3

## Hinweise zum Bau

- Entwurf: `prototype/ausbau/NeueSession.vue`.
- Geräte liegen als `strictObject` in `identity.ts`: Feld optional mit Vorgabe `false`, sonst fällt die ganze Liste weg. `provisionChatWorktree` verlangt heute ein Fenster. Start über `startNative`, Unterbrechen über `item.interrupt`.

## Abnahmekriterien

- [x] „Sessions starten“ ist ein eigenes Recht je Gerät, anfangs aus, vergeben am Rechner; vorhandene Kopplungen bleiben erhalten und haben es nicht.
  - Prüfung: critical · Test mit gespeicherten Geräten im heutigen Format · manual
  - Beleg: test · tests/unit/main/adapters/remote-control/starts.test.ts („behält Geräte aus einer Datei im bisherigen Format gekoppelt, ohne ihnen das neue Recht zu geben“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/components/sessions/RemoteDevices.test.ts („vergibt „Sessions starten“ getrennt vom Recht für Freigaben“) · 19248692c
- [x] Ohne das Recht lehnt der Rechner den Start ab, auch bei direktem Aufruf.
  - Prüfung: critical · Test der Route · manual
  - Beleg: test · tests/unit/main/adapters/remote-control/starts.test.ts („lehnt ohne das Recht Projekte, Angebot und Start ab, auch mit allen anderen Rechten“) · 19248692c
- [x] Zur Wahl stehen nur „Nur lesen“ und „Mit Freigabe“; anderes lehnt der Rechner ab.
  - Prüfung: critical · Test der Route · manual
  - Beleg: test · tests/unit/main/remote-control/session-start.test.ts („nennt offene Projekte ohne Pfade, je Projekt Anbieter, Modelle, Aufwand und nur die zwei Berechtigungen“, „lehnt ohne Recht, ohne offenes Projekt und jede nicht angebotene Wahl ab“) · 19248692c
- [x] Anbieter, Modell, Aufwand und Ordner (Hauptordner oder neuer Worktree) kommen vom Rechner; ein nicht angemeldeter Anbieter ist als solcher benannt.
  - Prüfung: standard · Test und Bild bei 390 px · studio
  - Beleg: test · tests/unit/renderer/src/phone/NewSession.test.ts („nimmt Projekt, Ordner, Anbieter, Modell, Aufwand und Berechtigungen vom Rechner“, „nennt einen nicht angemeldeten Anbieter beim Namen und lässt ihn nicht wählen“) · 19248692c
  - Beleg: manuell · Bild bei 390 px durchgesehen · 19248692c
- [x] Die neue Session erscheint am Rechner ohne Neuladen, und ein laufender Lauf lässt sich vom Handy unterbrechen.
  - Prüfung: standard · Test und Lauf in der App · manual
  - Beleg: test · tests/e2e/jobs/18-vom-handy-weiterarbeiten/session-vom-handy-starten.e2e.mjs („Die Session vom Handy antwortet dort und steht am Rechner; ohne Kopplung zeigt das Handy nichts mehr“) · 19248692c
  - Beleg: test · tests/unit/main/remote-control/session-start.test.ts („hält genau den gezeigten Lauf an, auch wenn er inzwischen weiterschrieb“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/NewSession.test.ts („unterbricht im Chat den gezeigten Lauf, solange kein Text im Feld steht“) · 19248692c
- [x] Brauchen Einrichtungsbefehle eines Worktrees eine Zustimmung, sagt das Handy das und erteilt sie nicht.
  - Prüfung: critical · Test · manual
  - Beleg: test · tests/unit/main/remote-control/worktrees.test.ts („stimmt Einrichtungsbefehlen nie zu und nennt den Branch, der bleibt“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/NewSession.test.ts („nennt fehlende Zustimmung und Worktree ohne Knopf zum Zustimmen, auch wenn man das Formular verließ“) · 19248692c

## Comments

- Gebaut in Welle 2 (5e88d1643, 8dbd35e5e, 12177c54b, d7f8468f9, c685b33f9, 63b011e82), Prüfung am Ende. Von Hand offen: ein Start vom Handy in der echten App.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Der E2E-Ablauf nutzt einen Ersatz-Anbieter; Start mit echtem Anbieter und Unterbrechen in der App sind von Hand offen.
