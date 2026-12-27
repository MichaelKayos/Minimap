---
stage: verify
---
# 81: Abbau des Zusammenbaus vollständig

**Früher:** `technik/148`

**What to build:** Seit `64` gibt `compose(parts, shell)` ein `Disposable` zurück, und der Test mit Fakes zeigt, dass danach kein IPC-Handler, kein Ereignis der Hülle, keine Berechtigung und kein Zuhörer am Prozess mehr hängt. Einiges bleibt beim Abbau stehen: Zuhörer, die `menu.ts` selbst an `app` meldet, die Zeitgeber der Sessions und der PTY-Helfer unter Windows. Außerdem prüft kein Test den Abbau von `onAttachmentsChanged`. Nach diesem Ticket räumt der Abbau alles ab, was der Zusammenbau angestoßen hat.

**Type:** task

**Status:** resolved

Bezug: [123](64-zusammenbau-mit-app-shell-port.md), Kommentar "Nicht abgebaut" und Hinweise im Review; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Menü:** `installMenu(parts)` meldet `app.on('browser-window-focus', …)` direkt an (`src/main/menu.ts:185`). Es meldet sich über die Hülle an (`shell.on`, wie in `compose`) oder gibt ein `Disposable` zurück, das `compose` mit `own(...)` übernimmt.
- **Sessions:** Die Abfrage in `sessions/activity.ts` (`poll`, Zeitgeber über `setTimeout`, Zeile 193 ff.) und die Zeitgeber in `sessions/index.ts` (`metadataTimer`, `pushTimer`) enden mit dem Abbau. Das Objekt aus `createSessions` bekommt `dispose()`; eine laufende Abfrage startet danach keine neue.
- **PTY-Helfer:** Der Helferprozess unter Windows (`adapters/node-pty/win32/host.ts`, `process.ts`) endet heute nur über den Ablauf zum Beenden. Der Abbau beendet ihn ebenfalls, ohne den Ablauf zum Beenden zu verdoppeln: Er ist ein Teil, den `compose` besitzt.
- **Test für `onAttachmentsChanged`:** Der Test von `compose` deckt den Abbau dieses Zuhörers ab (heute bleibt er grün, wenn `own(...)` fehlt), und `terminals.test.ts` prüft das `dispose` des Zuhörers.
- Was `65` an Zuständen auf Modulebene stehen ließ (`terminals.ts`, `attention-window.ts`, `stop.ts`, `window-title.ts`), bleibt außerhalb, solange es nichts anmeldet, das über den Abbau hinaus läuft.
- Abhängig von `80`, falls der Logger dann schon Parameter ist: dann bekommen die neuen `dispose`-Wege ihn ebenfalls als Parameter. Kein harter Blocker.

## Abnahmekriterien

- [x] Nach dem Abbau hängt kein Zuhörer aus `menu.ts` mehr an der App; der Test von `compose` prüft das mit dem echten `installMenu` oder einem Fake, der Anmeldungen zählt.
- [x] Nach dem Abbau läuft kein Zeitgeber der Sessions mehr (Test mit falschen Zeitgebern: nach `dispose()` keine offenen Zeitgeber aus `sessions/`).
- [x] Der PTY-Helfer endet mit dem Abbau; Test mit dem nachgebauten `utilityProcess` aus `58`.
- [x] Fehlt das `own(...)` um `onAttachmentsChanged`, scheitert ein Test.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `64` (Kommentar der Umsetzung "Nicht abgebaut", Hinweise des Reviews).
- 2026-12-09, Umsetzung:
  - **Menü:** `installMenu` meldet `browser-window-focus` über die Hülle an (`shell.on`, neues Ereignis in `AppShellEvents`; `menu.ts` importiert `app` nicht mehr) und gibt ein `Disposable` zurück, das auch die Zuhörer an `claudeReady`, Seitenleiste und Sprache abnimmt. `compose` übernimmt es mit `own(...)`.
  - **Sessions:** `ActivityWatch.dispose()` sagt den geplanten Lauf von `poll` ab; ein laufender plant danach keinen neuen und meldet nichts. `createSessions(...).dispose()` beendet die Abfrage, löscht `pushTimer` und `metadataTimer`, `schedulePush` plant danach nichts mehr. `compose` macht `own(sessions)`.
  - **PTY-Helfer:** `compose` besitzt den Port und macht `own({ dispose: () => pty.shutdown() })`, also denselben Schritt wie der letzte beim Beenden; ein zweiter Aufruf ist ohne Wirkung. Unter macOS und Linux endet damit jedes noch lebende Terminal mit `host-lost` (wie beim Beenden).
  - **Tests:** `compose.test.ts` nutzt jetzt das echte `installMenu` über einem nachgebauten `Menu` und zählt Anmeldungen an der Hülle, Zuhörer an `onAttachmentsChanged` und an der Sprache; ein Fall unter `win32` mit dem nachgebauten `utilityProcess` prüft `kill` des Helfers beim Abbau und keinen Neustart danach. Gegenprobe: Ohne `own(...)` um `onAttachmentsChanged`, um `installMenu` oder um `pty.shutdown` scheitert je ein Test. Neu `tests/unit/main/sessions/sessions.test.ts` (falsche Zeitgeber, nach `dispose()` `vi.getTimerCount() === 0`), zwei Fälle in `activity.test.ts`, einer in `terminals.test.ts` für `dispose` des Zuhörers.
  - **Abweichung, über den Entwurf hinaus:** `dispose()` der Sessions schließt auch die Wächter über Transkripte und Desktop-Archiv (`close()`), sofern sie schon liefen. Wird ein Wächter erst nach dem Abbau verlangt (eine Anfrage, die noch unterwegs war), bleibt er offen; eine Abfrage des Status, die erst nach dem Abbau verlangt wird, beendet sich dagegen sofort.
  - Der Abbau in `compose` deckt die Sessions nur über den eigenen Test von `createSessions` ab, nicht über den Test von `compose` (dort laufen echte Zeitgeber).
  - Nur mit Fakes unter Linux geprüft; über echtes Windows (Helfer, `browser-window-focus` von Electron) sagt das nichts. In der Produktion ruft niemand den Abbau auf (`main/index.ts`), er dient Tests und dem E2E-Einstieg.
  - `VITEST_MAX_WORKERS=1 npm run check`: Exit 0. `npm run test:pty`: Exit 0. `npm run quality:change -- --base feature/fundament`: "No introduced issues in 9 changed files". Grenze in `tests/lint/zustand-auf-modulebene.test.ts` unverändert 26 (kein neuer Zustand auf Modulebene).
  - Offen: E2E-Stufe `fake` nicht gelaufen (läuft beim Koordinator nach dem Zusammenführen); darum bleibt das Kriterium offen und das Ticket in `build`.
- 2026-12-09, Review: resolved. Alle Kriterien selbst geprüft. `menu.ts` importiert `app` nicht mehr, `browser-window-focus` läuft über `shell.on` (die Hülle reicht jedes Ereignis an `app` durch), das `Disposable` nimmt auch Sprache, Seitenleiste und `claudeReady` ab; `compose` macht `own(installMenu(...))`, `own(sessions)` und `own({ dispose: () => pty.shutdown() })`, `shutdown` ist unter Windows und Unix ein zweites Mal ohne Wirkung. Gezielte Tests grün (`compose`, `sessions`, `activity`, `terminals`, `menu-template`: 101). Gegenprobe nachgestellt: Ohne `own(...)` um `onAttachmentsChanged` oder um `installMenu` scheitern je drei Fälle von `compose.test.ts`, ohne `own(...)` um `pty.shutdown` der Fall unter `win32`. Kriterium E2E abgehakt mit dem Lauf des Koordinators auf ebf45173 (`npm run test:e2e`, Exit 0; fake 103 bestanden, 6 übersprungen; real 3/1, sprache 1, englisch 1). Keine neuen Unterdrückungen, keine geschwächten Tests.
  - Hinweis, kein Mangel eines Kriteriums: Ohne `own(sessions)` in `compose` bleibt `compose.test.ts` grün (die Umsetzung nennt das); das Kriterium verlangt nur den Test von `dispose()` mit falschen Zeitgebern, den `sessions.test.ts` liefert. Ebenso außerhalb der Kriterien: Ein Wächter über Transkripte oder Archiv, den eine noch laufende Anfrage erst nach dem Abbau anfordert, bleibt offen. Das ist kein Zeitgeber, und das Schließen der Wächter geht ohnehin über den Entwurf hinaus.
