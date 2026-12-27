---
stage: verify
---
# 11: Absturzberichte, nur lokal

**Früher:** `technik/183`

**What to build:** Absturzberichte, nur lokal.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.3, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.3; Review 8.1, 8.3. **Was:** `crashReporter.start({ uploadToServer: false })` vor `ready` (heute gibt es keinen); der Ordner ist aus dem Menü „Diagnose“ erreichbar; alte Berichte werden wie Diagnosen aufgeräumt. Hinweise der Versionsnotizen von Electron 45 zum Paket unter Windows beachten.

## Abnahmekriterien

- [x] Ein absichtlicher Absturz des Hauptprozesses im entwickelten Build hinterlässt einen Bericht; nichts verlässt den Rechner (kein Ziel konfiguriert, im Ticket belegt).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, umgesetzt (Kriterium nicht abgehakt, die Prüfung bleibt dem Review).
  - Änderung: `crashReporter.start({ uploadToServer: false })` im Adapter `src/main/adapters/electron/diagnostics.ts` (`startCrashReports`), im Zusammenbau (`app/compose.ts`) vor `whenReady` aufgerufen. Der Port `Diagnostics` bekam `crashFolder()` und `startCrashReports()`. Neuer Menüeintrag „Absturzberichte-Ordner öffnen“ / „Open Crash Reports Folder“ (Kennung `diagnostics-crash-folder`, Hilfe → Abschnitt Diagnose) mit Texten in `de` und `en`, samt Meldung bei Fehlschlag. Aufräumen: `pruneCrashReports` in `diagnostics-prune.ts` behält je Unterordner `pending` und `completed` von Crashpad die 10 neuesten Berichte (`.dmp` samt `.meta`, nach Änderungszeit), beim Start; Fremdes bleibt.
  - Kein Ziel: Der Aufruf nennt kein `submitURL` und setzt `uploadToServer: false` (Typen in `node_modules/electron/electron.d.ts`: `submitURL` ist nur nötig, wenn hochgeladen wird). Im Versuch bleibt der Bericht unter `Crashpad/pending`; es wird nichts gesendet. Sonst gibt es in `src/` kein `crashReporter`, kein `submitURL`.
  - Absturz im entwickelten Build (Linux, `npm run build`, dann `xvfb-run electron --no-sandbox out/main/index.js` mit `XDG_CONFIG_HOME` im Wegwerfordner): Hauptprozess mit `kill -SEGV` beendet, ohne Produktcode für den Absturz. Ergebnis: `Electron/Crashpad/pending/<id>.dmp` und `<id>.meta`, Prozess weg, Ausgabe „Segmentation fault“. Ein Vorversuch mit einem eigenen Mini-Hauptskript und `process.crash()` zeigte dasselbe Bild.
  - Geprüft: `npm run check:fast` grün (Typen, oxlint, Unit); Tests für `pruneCrashReports`, Menübefehl (`menu.test.ts`), Reihenfolge vor „bereit“ (`compose.test.ts`), Menüvorlage. Nicht geprüft: macOS und Windows (Pfad des Ordners `crashDumps` dort, Berichte unter `pending`/`completed` wie von Crashpad vorgesehen, aber nur unter Linux gesehen); `npm run check` nicht gelaufen (Regel: 7 GB).
  - Hinweise der Versionsnotizen von Electron 45 zum Paket unter Windows: nicht ohne Netz nachlesbar (`node_modules/electron` enthält keine Notizen), daher nicht beachtet; offen.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterium erfüllt (unter Linux belegt). Offen, nicht Teil des Kriteriums: Der Spec-Review vermutet, dass das Aufräumen unter Windows nicht greift, weil Crashpad dort anders ablegt (`reports/` statt `pending/`/`completed/`); ungeprüft, geht ins Gespräch. In die Prüfspalte.
