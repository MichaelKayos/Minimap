# 51: Session-Dialoge, Raster-Popup und Teiler als Komponenten prüfen

**What to build:** Die Dialoge rund um Sessions (Neue Session, Beenden, Start-Schritte, Start ohne `claude`), das Popup „Session daneben“, der Teiler, der Umbenennen-Knopf und die Rückfrage bei Links haben Komponententests; die E2E-Fälle dazu sind entfernt oder gehen in Smoke-Fällen auf.

**Type:** task

**Blocked by:** 40, 49

**Status:** needs-triage

## Abnahmekriterien

- [ ] `StartupHint.test.ts`: Befehl je System, PowerShell unter Windows, Hilfe-Link, „Kopieren“ wird „Kopiert“ und ruft `api.clipboard.writeText` (289).
- [ ] `NewSessionDialog.test.ts`: Titel, „Starten“ aktiv, Esc, sieben Berechtigungsmodi mit Erklärung, „Zurücksetzen“ (646, 2983).
- [ ] `StartSteps.test.ts`: erledigte und gescheiterte Schritte, Grund ohne „Attaching“, „Erneut versuchen“ emittiert `retry` (2225, 3178).
- [ ] `StopButton.test.ts`, `StopQuestionDialog.test.ts`: Klick öffnet die Session nicht, Fokus auf „Abbrechen“, Esc und ✕ antworten Nein (2948, 3104).
- [ ] `SessionPicker.test.ts`: Dialog, Esc, Klick daneben (6048); offene Session ausgegraut mit `aria-disabled` und `draggable="false"` (6063).
- [ ] `SplitSessionButton.test.ts`: gesperrt mit Grund „Es sind bereits zwei Hälften geöffnet.“ (6079).
- [ ] `SplitDivider.test.ts`: Home, End, Pfeile, `aria-valuenow`, Grenzen (5676).
- [ ] `RenameButton.test.ts`: gesperrt mit „Im Terminal /rename tippen.“ (6668).
- [ ] `LinkQuestionDialog.test.ts`: Fokus auf „Abbrechen“, Esc ist Nein, volle Adresse sichtbar (5353).
- [ ] E2E: 5676, 6048, 6063, 6668 entfernt; 289, 646, 2225, 2948, 2983, 3104, 3178, 5353, 6079 gekürzt oder in Smoke-Fällen aufgegangen (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. 6063 ist der Fall hinter `sessions/39` (auf macOS wackelig, beobachtet noch mit WebdriverIO). Der Attributtest beantwortet nicht, ob die App beim Ziehen einer ausgegrauten Karte wirklich eine Zone zeigt: Beim Entfernen von 6063 `sessions/39` kommentieren und dem Nutzer die Entscheidung geben (schließen oder eine Zeile im Split-Smoke).
