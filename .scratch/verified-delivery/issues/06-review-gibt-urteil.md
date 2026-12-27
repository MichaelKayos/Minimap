---
stage: verify
---

# 06: Review gibt ein Urteil, statt das Ticket zu schließen

**What to build:** Die eingebaute Vorlage „Review“ liefert ein Urteil für `## Comments` und lässt das Ticket in der Prüfspalte; dieselbe Regel gilt in `docs/agents/issue-tracker.md` dieses Repos und in der Vorlage der Einrichtung, sodass nur der Mensch schließt.

Plan: [Prüfen und Abnehmen](../spec.md), Q4, Q14, Q15, Q39. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die eingebaute Vorlage „Review“ (`src/shared/workflow/builtin-templates.ts`, de und en) bittet, jedes abgehakte Kriterium und seinen Beleg selbst zu prüfen und das Ergebnis als `- <Datum>, Review: abnehmen — <Begründung>` oder `- <Datum>, Review: zurückgeben — <Begründung>` für `## Comments` zurückzugeben; sie setzt weder `resolved` noch `stage` (Q4, Q14).
- [x] `docs/agents/issue-tracker.md`, Abschnitt „When reviewing“ und „Closing implementation tickets“, beschreibt „Urteil statt Schließen“; „Everything holds: set `**Status:** resolved`“ entfällt für Review-Sessions (Q15).
- [x] Die Vorlage der Einrichtung (`src/shared/setup/content/<sprache>/issue-tracker.md`, de und en) folgt derselben Regel; ihre `templateVersion` steigt.
- [x] `GLOSSARY.md`, **Spalte**: „eine Review-Session oder der Nutzer schließt es“ wird zu „eine Review-Session gibt ein Urteil, der Nutzer schließt es“.
- [x] Das Urteil ist im Format so festgelegt, dass `verified-delivery/04` es lesen kann (reine Funktion in `src/shared/workflow/`, mit Unit-Tests).
- [x] Unit-Tests für Vorlagen und Einrichtung angepasst.
- [x] Für die unabhängige Review aus [09](09-unabhaengige-review.md) bleibt die Session selbst schreibgeschützt. Ihr Urteil kann im Format aus Q14 übernommen werden, ohne ihr das Bearbeiten des Tickets zu erlauben.
- [x] Auch die Regel für Review-Sessions in AGENTS.md und docs/agents/triage-labels.md angleichen. Ein Test liest zwei Urteile, einen ungültigen Eintrag und ein Ticket ohne Urteil. Der jüngste gültige Eintrag gewinnt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 512416a22 · gebaut in Welle 2, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
