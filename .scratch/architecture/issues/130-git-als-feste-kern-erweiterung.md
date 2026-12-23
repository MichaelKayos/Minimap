# 130: Git als feste Kern-Erweiterung

**What to build:** Git wird die Kern-Erweiterung `git` in `corePlugins`. Ihre Einheit nimmt die Vertragsbereiche `git`, `git-bar` und `git-actions`, die Texte, den Eintrag in der Statusleiste und die Git-Leiste auf. Ihr Haupt-Teil besitzt die Git-Ports und Wächter. Sie lässt sich nicht abschalten; `worktrees` nutzt sie über `uses: ['git']`.

**Type:** task

**Blocked by:** 123

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E3), [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md), ADR 0016, 0017, 0022 bis 0026, `src/main/git/`, `src/shared/plugins/worktrees/index.ts`, `docs/howto/neue-kern-erweiterung.md`.

## Entscheidungen

Vom Nutzer entschieden ist E3 des Plans (fest, besitzt Ports, Wächter, Statusleiste und Git-Leiste, `worktrees` nutzt sie). Die Einzelheiten sind Vorschläge.

- Fest heißt: In der Liste der Erweiterungen steht `git` ohne Schalter, mit dem Wort „fest“ (Status als Wort). Ein gespeichertes `off` für `git` wird ignoriert. **Entschieden (Nutzer, 2026-12-19):** eine eigene Marke in `definePlugin` (`switch: 'fixed'`), unabhängig von erweiterungen/37; 37 liest sie später mit.
- Umzug wie bei den anderen Kern-Erweiterungen (Muster erweiterungen/08): Kanäle und Einstellungsschlüssel behalten ihre Namen, damit nichts bricht. Kein Umzug in `features/`-Ordner (architecture/76).
- Was nicht mitzieht: Anlegen und Vorbereiten von Worktrees für Sessions und Autopilot und die Git-Aktionen der Workflows (workflows/19) bleiben bei ihren Besitzern. Sie rufen Git über die Dienste der Erweiterung `git` (`provides`), nicht über eigene Adapter. `GitCli` bleibt ein Port des Kerns, den nur die Erweiterung `git` und diese benannten Nutzer verdrahten.
- Die Git-Voraussetzung (ADR 0024 Git) prüft die Erweiterung. Ohne Git meldet sie ihren Zustand als Wort, statt zu fehlen.

## Abnahmekriterien

- [ ] `git` steht in `corePlugins` mit Vertrag, Katalog, Statusleiste und Git-Leiste. `routes/all.ts` und `compose.ts` verdrahten keine Git-Routen mehr direkt.
  - Prüfung: review · fallow-Grenzen und Lint `core-glieder` grün; Grep findet keine Git-Route in `all.ts` · manual
- [ ] Die Liste der Erweiterungen zeigt `git` als fest, ohne Schalter. Ein gespeichertes `off` hat keine Wirkung.
  - Prüfung: standard · Unit-Test der Schalter; Live-Prüfung der Einstellungsseite · studio
- [ ] `worktrees` erklärt `uses: ['git']` und startet nach `git`. Autopilot, Sessions und workflows/19 nutzen Git über die Dienste der Erweiterung.
  - Prüfung: review · Unit-Test der Startfolge; fallow-Zonen zeigen keinen direkten Import von `src/main/git` außerhalb der Erweiterung · manual
- [ ] Die E2E-Journeys der Git-Leiste und der Worktrees laufen unverändert.
  - Prüfung: critical · betroffene Journeys grün in der CI; der Mensch bestätigt Commit und Push in der Git-Leiste von Hand · manual
- [ ] `docs/architecture.md`, `docs/howto/neue-kern-erweiterung.md` (feste Erweiterung) und `docs/breaking-changes.md` sind nachgezogen.
  - Prüfung: standard · Abschnitte vorhanden · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main). Ohne erweiterungen/19 nutzt der Haupt-Teil von `git` das heutige `provides`.
