# 31: `update` lehnt schreibgeschützte Dateien ab; der Editor speichert mit einem Aufruf

**What to build:** update lehnt schreibgeschützte Dateien ab; der Editor speichert mit einem Aufruf.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.1, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; technik/166; Review 5.1. **Was:** `files.update` gibt `read-only` zurück, wenn die Datei selbst schreibgeschützt ist, nicht erst das Laufwerk. Heute fragt `saveFile` (`src/main/explorer/save.ts`) vorher `mayChange`; die Frage entfällt, das Speichern im Editor ist genau ein Aufruf von `update`. Die Bedeutung von `read-only` am Port (`src/main/ports/environment-files.ts`) nennt beide Fälle. Text und Verhalten in der Oberfläche bleiben.

## Abnahmekriterien

- [ ] `saveFile` ruft außer `update` keine Methode des Ports, die den Zustand der Datei liest (Suche).
- [ ] Die Konformität (`fixtures/files/`) hat einen Fall „Datei schreibgeschützt“ mit `read-only`; der echte Adapter und `memoryFiles` bestehen ihn.
- [ ] Der vorhandene Test „schreibgeschützt“ für das Speichern läuft ohne inhaltliche Änderung grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
