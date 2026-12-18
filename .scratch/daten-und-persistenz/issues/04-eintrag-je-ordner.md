# 04: Ein Baustein für „Eintrag je Ordner“ in den App-Daten

**What to build:** Ein Helfer liest und ändert den Eintrag eines Ordners in einer Datei der App-Daten mit Schema, Vorgabe und Protokoll; die handgeschriebenen Kopien des Musters werden darauf umgestellt, ohne Schlüssel oder Format zu ändern.

**Type:** task

**Blocked by:** 03

**Status:** needs-triage

## Befund

- Das Muster „Datei lesen, Eintrag des Ordners nehmen, mit Schema prüfen, bei Fehler Vorgabe“ steht mindestens sechsmal von Hand: `src/main/agent-inbox/deferrals.ts:12`, `src/main/ipc/routes/inbox.ts:43`, `src/main/agent-inbox/notices.ts:10`, `src/main/environment/recent-items.ts:28`, `src/main/windows/window-state-store.ts:12`, `src/main/autopilot/folder-entries.ts:20`.
- Die Kopien unterscheiden sich: `notices.ts:11` fängt keinen Lesefehler, `deferrals.ts:17` und `inbox.ts:48` schweigen, `window-state-store.ts:16` und `folder-entries.ts:24` protokollieren. `folder-entries.ts` ist schon fast der Helfer, liegt aber unter `autopilot/` und nimmt kein Schema.
- Jede neue Datei je Ordner kopiert das Muster erneut; PR #49 (gemergt) hat es mit `extension-trust.json` getan (`src/main/ipc/plugins/extension-trust.ts:103`, `:112`, roher Pfad als Schlüssel, Lesefehler gilt als „nicht vertraut“).

## Abnahmekriterien

- [ ] Ein Helfer (Ort im Ticket begründet, etwa neben dem Port) nimmt Datei, Schlüsselregel, Schema und Vorgabe und bietet Lesen ohne Ausnahme und Ändern nur des eigenen Eintrags.
  - Prüfung: standard · Unit-Tests für fehlende Datei, kaputte Datei, ungültigen Eintrag, neuere Fassung · manual
- [ ] Die sechs genannten Stellen nutzen ihn; jede behält ihre heutige Schlüsselregel und ihr Format.
  - Prüfung: standard · bestehende Tests der Stellen grün, Test mit einer Datei des heutigen Stands je Stelle · manual
- [ ] Lesefehler landen einheitlich im Protokoll mit dem Namen der Datei.
  - Prüfung: standard · Test prüft den Protokolleintrag · manual

## Comments
