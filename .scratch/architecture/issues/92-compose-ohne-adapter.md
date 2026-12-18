---
stage: verify
---
# 92: `compose` importiert keinen Adapter

**Früher:** `technik/168`

**What to build:** `compose` importiert keinen Adapter.

**Type:** task

**Blocked by:** [89](89-ein-abbau.md)

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 2.4, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** `AppParts` trägt auch Fenster, Menü, PTY, App-Daten und CLI. `compose` importiert nichts aus `adapters/`. Der E2E-Einstieg nutzt `hostParts()` mit Ersatz für einzelne Teile. Die Bündel für Fortsetzen, Stoppen und Umbenennen baut das Modul Sessions, nicht `compose`. `pty-spawner.ts`, `permissions.ts` und das `switch` in `followWindowLifecycle` gehen in ihre Aufrufer auf.

## Abnahmekriterien

- [x] `tests/unit/main/app/compose.test.ts` kommt ohne `vi.mock` aus.
- [x] `tests/e2e/build/main.ts` wiederholt keine Verdrahtung.
- [x] Ein neuer Port braucht höchstens fünf Dateien ohne Fake (Port, Adapter, `host-parts`, `compose`, Verbraucher); ein Fake kommt nur dazu, wo Tests den Port ersetzen; im Rezept nachgezählt.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt auf `pol/technik-168`. **Änderung:** `AppParts` trägt jetzt auch `cli`, `pty(log)`, `appData(file, log)`, `windows(parts)` und `menu(parts)`; `compose.ts` importiert nichts mehr aus `adapters/` und nichts zur Laufzeit aus `windows/windows.ts` oder `menu/menu.ts`. `hostParts(platform)` wählt die Adapter (die Wahl des PTY je Plattform aus `pty-spawner.ts` steht jetzt dort); der E2E-Einstieg `tests/e2e/build/main.ts` ruft `hostParts(platform)` mit der Ersatz-Plattform und überschreibt nur `logged` (wie `main-real.ts`). Die Bündel für Fortsetzen, Beenden, Umbenennen und Archivieren baut `sessionActions` in `src/main/sessions/actions.ts`. `permissions.ts` ist in `compose` aufgegangen (`restrictPermissions(() => false)`), das `switch` von `followWindowLifecycle` in zwei Zuhörer in `compose`; `window-lifecycle.ts` behält nur die zwei reinen Entscheidungen. Damit der Test ohne `vi.mock` auskommt, zusätzlich: Die Sprachen des Systems kommen über die Hülle (`AppShell.preferredLanguages`, `createLanguage` nimmt sie als Parameter, `language.ts` importiert kein Electron mehr, Ausnahme aus `eslint-suppressions.json` entfernt); `fromAppWindow` nimmt `hasAppWindow` vom Fenster-Objekt statt aus `windows.ts`; das Folgen der Terminals (`onAttachmentsChanged`) hält jetzt `createSessions` und gibt es mit ihrem Abbau frei. Neu: `tests/unit/main/menu/menu.test.ts` (Neubau bei Sprachwechsel, Abbau aller Zuhörer), weil das echte Menü nicht mehr im Test des Zusammenbaus läuft.
- **Zahlen:** Dateien ohne Tests für einen neuen Port (Rezept `docs/howto/port-mit-adapter.md`): vorher 6 (Port, Adapter, `compose.ts`, `host-parts.ts`, E2E-Einstieg, Nutzer), nachher 5 (Port, Adapter, `compose.ts`, `host-parts.ts`, Nutzer); mit Fake 6, mit Route 7. **Abweichung:** Die Liste im Kriterium nennt statt `compose.ts` den Fake. `compose.ts` bleibt nötig, weil dort `AppParts` steht und der Port an den Nutzer geht; ein Fake ist nur nötig, wenn Tests oder E2E ersetzen. Fünf inklusive Fake ginge nur, wenn `compose` die Teile ungenannt durchreicht (etwa Routen, die ihre Abhängigkeiten selbst aus `AppParts` nehmen); das berührt `ipc/routes/all.ts` und den Router (Paket 2.9) und ist nicht gemacht.
- **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run check:fast`, `npx vitest run --project node tests/unit/main tests/unit/scripts` (138 Dateien grün), Lint-Tests `richtungen`, `unterdrueckungen`, `zustand-auf-modulebene`, `npm run build`, `npm run build:e2e` (beide E2E-Einstiege bauen), `npm run budget`, `npm run quality:change -- --base feature/fundament` (Exit 0; zwei geschätzte CRAP-Warnungen in `menu/menu.ts`, Funktionen unverändert). **Nicht geprüft:** `npm run check` und E2E (laufen am Ende der Welle), die echte App von Hand, `hostParts` selbst ohne Unit-Test (die Wahl des PTY je Plattform prüfte vorher `pty-spawner.test.ts`, jetzt nur E2E unter Linux).
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Kriterium 3 nicht erfüllt: Ein neuer Port braucht 5 Dateien ohne Fake, 6 mit Fake (`docs/howto/port-mit-adapter.md`). Darum nicht in der Prüfspalte.
- 2026-12-10, Kriterium 3 geändert (entschieden mit Luis): `compose.ts` gehört immer dazu, ein Fake nur bei Bedarf. Nachgezählt 5 ohne Fake. Damit in der Prüfspalte.
