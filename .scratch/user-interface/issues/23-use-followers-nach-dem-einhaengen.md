# 23: `useFollowers` beginnt auch nach dem Einhängen

**What to build:** `useFollowers` lässt seine Stores auch dann folgen, wenn es erst nach dem Einhängen der Komponente gerufen wird, statt stumm nichts zu tun.

**Type:** task

**Blocked by:** –

**Status:** needs-triage

`useFollowers` (`src/renderer/src/composables/use-followers.ts:30`) hängt sein `start` in einer Komponente immer an `onMounted`. Ist sie schon eingehängt, läuft dieses `onMounted` nie, und kein Store folgt dem Hauptprozess; eine Meldung gibt es nicht. Dieselbe Falle war in `useWindowKey` ein Fehler (CALM-1, agenten-zugriff/10), dort behoben mit `whenMounted` aus `use-dom-event.ts`.

Heute ist es kein Fehler: Alle Aufrufer rufen es im Setup oder ohne Instanz, geprüft durch Lesen am 25.12.2026.

## Abnahmekriterien

- [ ] Aus dem `onMounted` einer Komponente gerufen, folgen die Stores sofort; im Setup beginnt das Folgen weiter beim Einhängen, beim Rendern ohne DOM nie.
  - Prüfung: standard · ein Test je Fall · manual
- [ ] Mit dem Scope des Aufrufers melden sich die Stores in beiden Fällen ab.
  - Prüfung: standard · Test · manual

## Comments

- 2026-12-25: Nebenbefund aus der Behebung von CALM-1 (`pr-369/paket-calm-1`, `3cb62b8ef`).
