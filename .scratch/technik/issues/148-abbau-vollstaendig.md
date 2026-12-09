---
stage: build
---
# 148: Abbau des Zusammenbaus vollständig

**What to build:** Seit `123` gibt `compose(parts, shell)` ein `Disposable` zurück, und der Test mit Fakes zeigt, dass danach kein IPC-Handler, kein Ereignis der Hülle, keine Berechtigung und kein Zuhörer am Prozess mehr hängt. Einiges bleibt beim Abbau stehen: Zuhörer, die `menu.ts` selbst an `app` meldet, die Zeitgeber der Sessions und der PTY-Helfer unter Windows. Außerdem prüft kein Test den Abbau von `onAttachmentsChanged`. Nach diesem Ticket räumt der Abbau alles ab, was der Zusammenbau angestoßen hat.

**Type:** task

**Status:** ready-for-agent

Bezug: [123](123-zusammenbau-mit-app-shell-port.md), Kommentar "Nicht abgebaut" und Hinweise im Review; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Menü:** `installMenu(parts)` meldet `app.on('browser-window-focus', …)` direkt an (`src/main/menu.ts:185`). Es meldet sich über die Hülle an (`shell.on`, wie in `compose`) oder gibt ein `Disposable` zurück, das `compose` mit `own(...)` übernimmt.
- **Sessions:** Die Abfrage in `sessions/activity.ts` (`poll`, Zeitgeber über `setTimeout`, Zeile 193 ff.) und die Zeitgeber in `sessions/index.ts` (`metadataTimer`, `pushTimer`) enden mit dem Abbau. Das Objekt aus `createSessions` bekommt `dispose()`; eine laufende Abfrage startet danach keine neue.
- **PTY-Helfer:** Der Helferprozess unter Windows (`adapters/node-pty/win32/host.ts`, `process.ts`) endet heute nur über den Ablauf zum Beenden. Der Abbau beendet ihn ebenfalls, ohne den Ablauf zum Beenden zu verdoppeln: Er ist ein Teil, den `compose` besitzt.
- **Test für `onAttachmentsChanged`:** Der Test von `compose` deckt den Abbau dieses Zuhörers ab (heute bleibt er grün, wenn `own(...)` fehlt), und `terminals.test.ts` prüft das `dispose` des Zuhörers.
- Was `124` an Zuständen auf Modulebene stehen ließ (`terminals.ts`, `attention-window.ts`, `stop.ts`, `window-title.ts`), bleibt außerhalb, solange es nichts anmeldet, das über den Abbau hinaus läuft.
- Abhängig von `147`, falls der Logger dann schon Parameter ist: dann bekommen die neuen `dispose`-Wege ihn ebenfalls als Parameter. Kein harter Blocker.

## Abnahmekriterien

- [ ] Nach dem Abbau hängt kein Zuhörer aus `menu.ts` mehr an der App; der Test von `compose` prüft das mit dem echten `installMenu` oder einem Fake, der Anmeldungen zählt.
- [ ] Nach dem Abbau läuft kein Zeitgeber der Sessions mehr (Test mit falschen Zeitgebern: nach `dispose()` keine offenen Zeitgeber aus `sessions/`).
- [ ] Der PTY-Helfer endet mit dem Abbau; Test mit dem nachgebauten `utilityProcess` aus `115`.
- [ ] Fehlt das `own(...)` um `onAttachmentsChanged`, scheitert ein Test.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `123` (Kommentar der Umsetzung "Nicht abgebaut", Hinweise des Reviews).
