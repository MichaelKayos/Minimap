# 50: Ein Schema für Einstellungen

**What to build:** Ein Schema für Einstellungen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.2, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.2; Review 6, 8.2, 4. **Was:** Eine Liste in `src/shared`: Schlüssel, Typ, Vorgabe, Valibot-Schema. Ein getyptes `get`/`set` im Hauptprozess, ein Ereignis „geändert“, ein Store in der Oberfläche. Ersetzt die acht Module mit `APP_FILES.settings` (`ipc/routes/setup.ts`, `explorer/auto-save.ts`, `workflow/preferences.ts`, `workflow/backlog-sections.ts`, drei unter `sidebar/`, `i18n/index.ts`) und die Tripel im Vertrag. Geprüft wird beim Lesen nach dem Muster aus 2.12. Schlüssel sind stabil. Dazu eine kurze Liste `docs/breaking-changes.md` für Befehls-IDs, Schlüssel und Formate auf der Platte. Kein Dialog für Einstellungen.

## Abnahmekriterien

- [ ] Eine neue Einstellung braucht zwei bis drei Dateien (im Rezept nachgezählt).
- [ ] Vorhandene `settings.json` werden unverändert gelesen (Test mit einer Datei des heutigen Stands).
- [ ] Ein Wert außerhalb des Schemas fällt auf die Vorgabe und steht im Protokoll.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
