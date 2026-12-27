# 04: Native Chats als eigene Funktion `src/main/native-sessions/`

**What to build:** Die Module der nativen Chats aus `src/main/sessions/` in einen eigenen Ordner des Hauptprozesses mit Einstiegsdatei und fallow-Zone verschieben, ohne Verhalten zu ändern.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/sessions/` hat 50 Dateien und 7 625 Zeilen (Stand 94b02eb4a). Davon gehören 20 Dateien `native-*.ts` (3 126 Zeilen) plus die vier `mail-*.ts` aus PR #111 (647 Zeilen), `automation-store.ts`, `automation-run.ts`, `change-hunks.ts`, `team-evidence.ts` und `independent-review.ts` zu den nativen Chats über `NativeAgentProvider`.
- Die Nähte zu den Terminal-Sessions sind schmal: `migration-plan.ts:9` und `team-evidence.ts:4` lesen `native-store`, `automation-run.ts:4–5` nur Typen, nach außen `index.ts:15–20`. Die nativen Module importieren aus dem übrigen Ordner nur `automation-*`, `change-hunks`, `independent-review`, `team-evidence` und `mail-*` (`native-automations.ts:13–14`, `native-changes.ts:19`, `native-sessions.ts:3`, `native-team.ts:9`, `native-mail.ts:7–10`).
- Warum es stört: Zwei Session-Modelle teilen eine fallow-Zone (`.fallowrc.main.jsonc:68`, Richtungen `:120`) und einen Ordner; wer an Terminal-Sessions arbeitet, liest die Chats mit, und die Notiz `src/main/sessions/CLAUDE.md` gilt nur für eines der Modelle.

## Abnahmekriterien

- [ ] Neuer Ordner `src/main/native-sessions/` mit `index.ts`, eigener Zone und Richtungen in `.fallowrc.main.jsonc`, ohne Kreis zu `sessions`.
  - Prüfung: standard · `npm run quality` ohne Befund, `tests/lint/ordner-des-hauptprozesses.test.ts` grün · manual
- [ ] Die Tests ziehen gespiegelt mit nach `tests/unit/main/native-sessions/`.
  - Prüfung: standard · Zahl der Tests vorher und nachher gleich · manual
- [ ] `docs/architecture.md` und `src/main/sessions/CLAUDE.md` nennen den neuen Ordner.
  - Prüfung: standard · Abschnitt „Schichten und Ordner“ und Kopf der Notiz verglichen · manual
- [ ] Verhalten unverändert.
  - Prüfung: standard · `npm run check` grün, Journey der nativen Chats im Kern grün · manual

## Comments
