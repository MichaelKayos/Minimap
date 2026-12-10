# 181: Die Oberfläche über `app://` statt `file://`

**What to build:** Die Oberfläche über `app://` statt `file://`.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.1, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.1; Review 8.1. **Was:** `protocol.handle` für ein eigenes Schema, registriert als sicher und standard. Heute lädt `src/main/adapters/electron/windows.ts` mit `loadFile`. Ein Pfad außerhalb des Ordners der Oberfläche wird mit `containsPath` abgewiesen. CSP als Kopfzeile der Antwort, mit `object-src 'none'` und `frame-src 'none'`. Danach die Fuse `grantFileProtocolExtraPrivileges: false`. Die Prüfung des Absenders (`ipc/sender.ts`) kennt die neue Herkunft. technik/87 (Bilder über ein eigenes Schema) baut darauf auf.

## Abnahmekriterien

- [ ] E2E aller Stufen grün; ein Fall prüft, dass `app://…/../` nichts ausliefert.
- [ ] Die Paketprüfung (`scripts/package/check-package.mjs`) liest die neue Fuse.
- [ ] Bilder und Vorschauen laden weiter (`08-vorschau-und-canvas`).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
