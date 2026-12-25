# 15: Bug: Nach dem Löschen eines Designsystems liegt der Fokus auf `body`

**What to build:** Ist ein Designsystem gelöscht, verschwindet seine Zeile und mit ihr die Stelle, an die der Dialog den Fokus zurückgäbe; wer mit der Tastatur arbeitet, beginnt am Anfang des Fensters.

**Type:** bug

**Status:** needs-triage

## Was passiert

`remove` in `src/renderer/src/stores/studio-design-systems.ts` schließt den Dialog, danach fällt die Zeile aus der Liste. Weder der Store noch `StudioDesignSystemDeleteDialog.vue` oder `StudioDesignSystems.vue` setzen den Fokus. `docs/howto/dialog.md` verlangt das vom Aufrufer, wenn es das Element nicht mehr gibt.

## Was passieren sollte

Der Fokus liegt auf der nächsten Zeile, nach der letzten auf der vorherigen, ohne Designsysteme auf dem Knopf zum Anlegen. Das gilt in der Seitenleiste und in der Studio-Übersicht, jeweils dort, wo man das Löschen begann.

## Schritte zum Nachstellen

1. Studio mit zwei Designsystemen öffnen.
2. Aus ⋯ des einen „Löschen …“ wählen und bestätigen.
3. Mit Tab weitergehen: Der Fokus beginnt am Anfang des Fensters.

## Abnahmekriterien

- [ ] Ein Komponententest mit Liste und Dialog stellt den Verlust nach: vor der Änderung rot, danach liegt der Fokus auf der nächsten Zeile.
  - Prüfung: standard · Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Ebenso geprüft: letzte Zeile der Liste, einziges Designsystem, Löschen aus der Übersicht.
  - Prüfung: standard · Je Fall ein Test · manual
- [ ] Scheitert das Löschen, bleibt der Dialog offen und behält den Fokus.
  - Prüfung: standard · Komponententest mit einem Grund · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr.
  - Prüfung: standard · Fokus nach dem Löschen im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-76, P2, hält nicht auf), dort in der App gesehen, älter als oberflaechen-architektur/74.
- 2026-12-25, am Code bestätigt auf `68c54c1da`; ein Wegwerf-Komponententest, in dem der Dialog sich ⋯ der Zeile gemerkt hat, zeigt nach dem Löschen `body`. Das Ticket bleibt also nötig, auch wenn oberflaechen-architektur/77 behoben ist. In der App nicht nachgestellt.
- Den Abbruch mit Esc aus demselben Menü behandelt oberflaechen-architektur/77.
