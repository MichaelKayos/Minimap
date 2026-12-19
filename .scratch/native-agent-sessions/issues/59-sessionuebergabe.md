---
stage: build
---

# 59: M15 · Aus Sessions übernehmen und Agenten wechseln

**What to build:** Mit der Übergabe aus Ticket 27 aus einer bestehenden Session einen Arbeitsstand erstellen und mit anderem Agenten fortsetzen.

**Type:** task

**Blocked by:** 58

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Auszüge explizit wählen, Entwurf bearbeiten und abbrechen. Quellchat, Arbeitskopie und bereits vorhandene Entwürfe bleiben intakt.
- [ ] Nach Neustart von Codex zu Claude Code wechseln. Empfänger und Fassung vor Übergabe prüfen. Nur die bestätigte Auswahl erreicht das Ziel genau einmal.
- [x] Keine stillschweigende Übertragung von Konto, Rechten oder Gesprächsdetails. Bei fehlendem Werkzeug kontrollierten Textentwurf anbieten.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D01, D07, D09, D19, D22, D29](../specs/m15-entscheidungen.md) · Dachkriterien 39.15, 39.38

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 7 (f3ebd218e bis 557a6cee9, Merge 2a6d8cef0), Prüfung am Ende. Abweichung: Einstieg „Arbeitsstand aus Chat …“ im Session-Menü statt als Knopf „Übernahme“ am Eingabefeld wie im Clickdummy. Übergabe und Anhängen sind zwei Schritte; scheitert das Anhängen, meldet der Chat „Arbeitsstand nicht angehängt“. Echte Anbieter und Neustart in der App brauchen E2E oder Live-Prüfung.

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (Abrechnung des Versands, gilt auch für die Übergabe). Offen: 59.2, Wechsel von Codex zu Claude Code nach Neustart nur mit Fakes belegt, echte Anbieter fehlen. Abweichung: Einstieg „Arbeitsstand aus Chat …“ im Session-Menü statt am Eingabefeld. Der Textweg bucht keine Verwendung. Von Hand: echter Wechsel Codex → Claude Code nach App-Neustart. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
