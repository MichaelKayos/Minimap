# 69: Grilling: Minimap-Agenten mit Mini-Brain und Big-Brain

**What to build:** Die Entscheidungen B1–B11 und die Zusammenstöße Z1–Z5 mit PR #115 aus dem [Entwurf](../specs/minimap-agenten.md) mit dem Nutzer klären und festhalten.

**Type:** grilling

**Status:** resolved

## Abnahmekriterien

- [x] Z1–Z5 sind entschieden, jede mit Bezug auf H1, H2 und Ticket 04 aus PR #115; wo #115 sich ändert, steht es als Nachtrag dort, sobald #115 gemergt ist.
  - Prüfung: critical · Nutzer bestätigt jede Antwort · manual
  - Beleg: manuell · Nutzer am 2026-12-24 (Q103), festgehalten als E113 im [Plan der Zielarchitektur](../../architecture/specs/zielarchitektur.md); Z1 durch E27 ersetzt; Nachtrag in #115 gemergt
- [x] B1–B11 sind entschieden oder vertagt, mit Grund, in der Spec als neue Entscheidungen.
  - Prüfung: review · Jede B hat eine Antwort · manual
  - Beleg: manuell · M1–M11 im Entwurf, Grilling mit dem Nutzer am 2026-12-20
- [x] D1 der Agenten-API (agenten-zugriff/01) ist gemeinsam mit B9 entschieden; `GLOSSARY.md` hat Minimap-Agent, Mini-Brain, Big-Brain, Gedanke und Takt.
  - Prüfung: standard · Einträge ohne Doppelung zu Agentenprofil und Chat · manual
  - Beleg: manuell · agenten-zugriff Q1 = M9; Einträge in `GLOSSARY.md`
- [x] Tickets 39, 49 und 56 sind an die Antworten angepasst oder mit Verweis geschlossen.
  - Prüfung: review · Kommentar in jedem · manual
  - Beleg: manuell · Kommentare vom 2026-12-20 in 39, 49, 56

## Comments

- 2026-12-20: Gegrillt. Z3 zuerst „eigene Schleife“, nach dem Hinweis zu Abos umentschieden auf Anbieter-Sessions mit kurzen eigenen Modellaufrufen (M3). Kriterium 1 bleibt offen, bis #115 gemergt ist und dort der Nachtrag zu H1, H2 und Ticket 04 steht; die Antworten selbst stehen in M1–M4 und M10.
- 2026-12-20: `npm run check` (mit `MINIMAP_TEST_WORKERS=4`) scheiterte am ersten Schritt (Abhängigkeiten): In diesem Worktree fehlt `node_modules`, `npm error missing: happy-dom@21.0.4 … vue@3.5.47`, Exitcode 1. Die Änderung ist nur Markdown; die Kriterien sind manuell belegt. Kein CI-Lauf, nichts gepusht.
- 2026-12-23: Der Nachtrag zu H1, H2 und Ticket 04 ist in PR #115 geschrieben ([Spec](../../agent-harness/spec.md#entscheidungen-grilling-19-dezember-2026), [04](../../agent-harness/issues/04-gemeinsame-bausteine.md)). Kriterium 1 bleibt offen: #115 ist noch nicht gemergt, und die Bestätigung steht dem Nutzer zu.
- 2026-12-24: Geschlossen mit Erlaubnis des Nutzers (E112). PR #115 ist gemergt; der Nutzer hat Z2 bis Z5 bestätigt, Z1 gilt in der Fassung von E27 (E113).
