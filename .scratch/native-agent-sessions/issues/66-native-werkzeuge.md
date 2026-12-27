---
stage: build
---

# 66: M15 · Native Werkzeuge und Textübergabe angleichen

**What to build:** Freigegebene Operationen über Anbieteradapter hinter derselben Berechtigungsprüfung verfügbar machen.

**Type:** task

**Blocked by:** 64

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Je qualifiziertem Adapter auflisten, lesen, gezielt nachladen, vorschlagen, Fortschritt melden und Historie abrufen. Technische Fähigkeiten separat ausweisen.
- [x] Falsches Konto, unbekannte Session, widerrufener Zugriff und Schreiben auf weitere Quellen werden über jeden Adapter abgewiesen. Konflikte wie im Editor behandeln.
- [x] Bei fehlender Fähigkeit bleibt der überprüfbare Textweg erhalten. Er verleiht keine Schreibrechte und startet keinen zusätzlichen Auftrag.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D18, D19, D28, D29](../specs/m15-entscheidungen.md) · Dachkriterien 39.46, 39.49

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 9 (4d322cd09 bis 4e52c372a, Merge ab4124505), Prüfung am Ende. Anbieterneutrale Werkzeugschicht `createAgentTools` (list, read, load, suggest, progress, history) nur über `as(recipient)`, Identität aus der Bindung. Kein echter Adapter qualifiziert (Forschung 46): Claude und Codex melden `work-context-tools: unsupported` und bleiben beim Textweg. Noch nicht in compose/all.ts erzeugt (Anschluss mit 69). Offen: Werkzeuglesen ohne Quellverwendung (D14?); vorläufige Zielfreigabe des Textwegs schreibbar.

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (`use-source` belegt Werkzeuglesen einer Quelle, S-33; vorläufige Freigabe der Fortsetzung nur lesend). Offen: 66.1, kein nativer Adapter qualifiziert (Claude und Codex `work-context-tools: unsupported`), die Fähigkeit steht nicht in der Oberfläche; einziger Abnehmer ist MCP. Grenze: der Textweg des Grundkontexts legt weiter eine vorläufige Zielfreigabe an (heute ohne Schreibkanal). Von Hand: nur mit qualifiziertem echtem Adapter. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
