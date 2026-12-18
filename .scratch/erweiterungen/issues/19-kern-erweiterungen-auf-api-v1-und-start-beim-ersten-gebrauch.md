---
stage: backlog
---
# 19: Kern-Erweiterungen auf API v1 und Start beim ersten Gebrauch

**What to build:** Systemmonitor, Inbox, Canvas und Worktrees nutzen dieselbe Erweiterungs-API v1 wie Nutzer-Erweiterungen und starten erst beim ersten Gebrauch, statt beim Start der App über `parts` und Fabriken (`@unstable`). Dazu aktivieren Haupt-Teile von Nutzer-Erweiterungen im Erweiterungs-Host erst beim ersten Aufruf, Ereignis oder Befehl. Abgespalten aus dem Review des Laufs PR #49 (Spec-Review P1-3/P1-7, Widersprüche zu Q1, Q12, Q17, Q30).

**Type:** task

**Blocked by:** 09, 12, 16

**Status:** needs-triage

Plan: [spec.md](../spec.md) (Q1, Q12, Q17, Q22, Q30), [Architektur](../specs/architektur.md), `docs/breaking-changes.md` (Eintrag „API v1“, Kern-Erweiterungen bleiben vorerst auf `parts`), `docs/howto/neue-kern-erweiterung.md`.

## Entscheidungen

1. Eigenes Ticket nach dem Lauf PR #49, nicht in diesem Lauf (Nutzerentscheidung 2026-12-18).
2. Die Startfolge nach `uses` im Host ist schon gebaut (Lauf PR #49); offen ist nur die lazy Aktivierung (Nutzerentscheidung 2026-12-18).

## Abnahmekriterien

- [ ] Jede Kern-Erweiterung bekommt ihr Kontextobjekt über `lazyExtension`/`createExtensionApi` und baut ihre Dienste erst beim ersten Gebrauch (Seite, Befehl, Ereignis, Beitrag); vorher kostet sie beim Start der App nichts außer ihrer Beschreibung.
- [ ] `parts` und die Fabriken mit `@unstable` sind entfernt oder nur noch intern im Plugin-Host; `docs/breaking-changes.md` nennt die Änderung.
- [ ] Haupt-Teile von Nutzer-Erweiterungen aktivieren im Host beim ersten Aufruf von `ext.<id>.*`, beim ersten abonnierten Ereignis oder Befehl; `activate`-Frist und Startfolge nach `uses` bleiben.
- [ ] Ticket 16, Kriterium 1 (`events.on/since` gleich für Kern- und Nutzer-Erweiterungen im Haupt-Teil) ist erfüllt.
- [ ] Startzeit der App mit allen Kern-Erweiterungen an ist nicht schlechter als vorher (Messung vorher/nachher).

## Comments
