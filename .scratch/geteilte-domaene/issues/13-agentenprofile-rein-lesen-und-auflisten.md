# 13: Agentenprofile rein lesen und auflisten

**What to build:** `readFrontmatter`, `readProfileDocument` und `readProfile` ziehen nach `src/shared/agent-profiles/`; dazu kommt eine reine Liste aller Profile eines Ordners.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

[Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Folgeticket F2.

## Abnahmekriterien

- [ ] `src/shared/agent-profiles/` nutzt kein `Buffer`; die Grenze von 64 KiB gilt weiter.
  - Prüfung: standard · Test mit einem Text knapp darüber und knapp darunter, auch mit Umlauten · manual
- [ ] Die Aufrufer unter `src/main` nutzen die Funktionen aus `src/shared`; die Tests unter `tests/unit/main/agent-profiles/` und `agent-inbox/` laufen.
  - Prüfung: standard · Lauf beider Testordner · manual
- [ ] Die Liste gibt je Datei das Profil oder einen Grund aus der geschlossenen Menge, in fester Reihenfolge.
  - Prüfung: standard · Unit-Test mit gültigen und ungültigen Profilen · manual

## Comments

- Ort: `src/shared/agent-profiles/read.ts` (vorher `src/main/agent-profiles/markdown.ts`), Tests in `tests/unit/shared/agent-profiles/read.test.ts`. `src/main/agent-profiles/index.ts` reicht das Format nicht weiter; die Aufrufer importieren es direkt.
- Für 17: `listProfiles(namen, textOf)` nimmt die Dateinamen von `.minimap/agents` und einen Leser und reicht dessen eigene Gründe durch. Es zählen dieselben Dateien wie in der Inbox, eine Datei mit unpassendem Namen steht als `id-mismatch` in der Liste. Ein Bündel daraus enthält kein Modul aus `src/shared/i18n/`.
- Abweichung von der Erhebung: `agentsIn` (`src/main/app/access-parts.ts`) nennt weiter jede Datei, deren Name eine ID ist, ohne sie zu lesen. Es teilt nur die Namensregel (`profileIdOf`); mit der Liste fielen Agenten mit ungültigem Profil aus der Zugriffsanzeige.
