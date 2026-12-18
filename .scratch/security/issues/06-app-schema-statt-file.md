---
stage: verify
---
# 06: Die Oberfläche über `app://` statt `file://`

**Früher:** `technik/181`

**What to build:** Die Oberfläche über `app://` statt `file://`.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.1, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.1; Review 8.1. **Was:** `protocol.handle` für ein eigenes Schema, registriert als sicher und standard. Heute lädt `src/main/adapters/electron/windows.ts` mit `loadFile`. Ein Pfad außerhalb des Ordners der Oberfläche wird mit `containsPath` abgewiesen. CSP als Kopfzeile der Antwort, mit `object-src 'none'` und `frame-src 'none'`. Danach die Fuse `grantFileProtocolExtraPrivileges: false`. Die Prüfung des Absenders (`ipc/sender.ts`) kennt die neue Herkunft. architecture/48 (Bilder über ein eigenes Schema) baut darauf auf.

## Abnahmekriterien

- [x] E2E aller Stufen grün; ein Fall prüft, dass `app://…/../` nichts ausliefert.
- [x] Die Paketprüfung (`scripts/package/check-package.mjs`) liest die neue Fuse.
- [x] Bilder und Vorschauen laden weiter (`08-vorschau-und-canvas`).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, Entscheidung Koordinator 2026-12-10: (1) `app://` gilt nicht beim Entwickeln. Mit Dev-Server lädt Vite (HMR), das Schema wird dann nicht angemeldet. (2) CSP nach Alternative A: `object-src 'none'` und `frame-src 'none'` stehen auch im `<meta>` von `src/renderer/index.html`. Ein Unit-Test hält `<meta>` und Kopfzeile gleich; Unterschiede für das Entwickeln nennt er mit Grund (heute keine). Die Konfiguration des Dev-Servers bleibt unverändert. (3) Der Host `minimap` (`app://minimap/…`) ist in Ordnung.
- 2026-12-10, umgesetzt (Agent, Paket 5.1). **Änderung:**
  - Neu `src/main/adapters/electron/app-protocol.ts`, ohne Electron. Es enthält das Schema, `APP_PAGE_URL`, die CSP als Konstante und `appFileOf`: Pfad dekodieren, mit dem Ordner der Oberfläche verbinden und mit `containsPath` prüfen. Abgewiesen werden ein fremder Host, kaputtes Kodieren, NUL und der Ordner selbst.
  - `windows.ts` meldet das Schema vor „bereit“ als standard, secure und supportFetchAPI an. Beim ersten Fenster meldet es `protocol.handle` an. Die Datei kommt über `net.fetch`, mit der CSP als Kopfzeile; fehlt die Datei oder liegt sie draußen, gibt es 404. Geladen wird mit `loadURL` statt `loadFile`.
  - `app-page.ts`, das `ipc/sender.ts` nutzt, erkennt `app://minimap/index.html`. Eine Seite über `file://` gilt nicht mehr als Seite der App.
  - Die Fuse `grantFileProtocolExtraPrivileges: false` steht in `electron-builder.yml`. `scripts/lib/fuses.mjs` verlangt sie, und `check-win-package.mjs` und `check-linux-package.mjs` lesen sie darüber. Die Auswertung ist als reiner Helfer `fuseMismatches` herausgezogen und hat einen Unit-Test.
  - Der Lint-Test `pfade-im-buendel` erwartet jetzt den Ordner `out/renderer` statt der `index.html`.
- **Zahlen:** Die Oberfläche lädt über `app://` statt `file://`. `npm run lint` meldet 32 Warnungen, vorher wie nachher; keine angefasste Datei ist über `max-lines`. `quality:change -- --base feature/fundament` findet nichts.
- **Kriterien:**
  - E2E: Der neue Fall `tests/e2e/fake/23-app-schema.e2e.mjs` ist grün. Er prüft die Adresse `app://minimap/index.html` und die CSP-Kopfzeile. Auf `../package.json`, `..%2f..%2fpackage.json`, `%2e%2e/%2e%2e/package.json` und `..%5c..%5cpackage.json` antwortet die App mit 404, obwohl darüber die `package.json` des Repositorys liegt. In der Stufe fake liefen einzeln 01 (1/1), 08 (6/6), 10 (2/2) und 23 (1/1), alle grün. Nicht gelaufen sind die volle Suite und die Stufen real, sprache und englisch; das ist Sache des Koordinators am Ende der Welle.
  - Paketprüfung: `tests/unit/scripts/fuses.test.ts` prüft das Auswerten der Ausgabe von `electron-fuses read` und den Eintrag in `electron-builder.yml`. Nicht geprüft ist das an einem gebauten Paket, weil `check:full` nicht lief.
  - Bilder und Vorschauen: 08 ist grün (6/6), ebenso 10 mit SVG (2/2). Bilder kommen über `blob:` und sind von der Änderung nicht berührt.
- **Geprüft:** `typecheck`, `format:check`, `check:fast`, die gezielten Unit-Tests (`app-protocol`, `app-page`, `windows`, `fuses`), der Lint-Test `pfade-im-buendel`, `build:e2e`. **Nicht geprüft:** `npm run check`, die volle E2E-Suite, das Paket, macOS (08) und der Dev-Modus von Hand.
- 2026-12-10, Koordinator, Abschluss Welle 5: alle Kriterien erfüllt; `npm run check` und die volle E2E-Suite (146 Fälle) grün auf dem Endstand der Welle (d0f3b42e), Fall 23 dabei. In die Prüfspalte.
