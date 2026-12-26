# 02: Kontaktformat und Leser

**What to build:** Valibot-Schema und Leser für `.minimap/contacts/<id>.md` im Kern, mit Diagnose statt Verwerfen und Aktualisierung bei Dateiänderungen.

**Type:** task

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V1–V4, [Format](../spec.md#format) · Vorbild: `src/shared/agent-profiles/model.ts`, `src/main/agent-profiles/markdown.ts`

## Abnahmekriterien

- [ ] `src/shared/contacts/model.ts` beschreibt Kontakt (`Contact`) und Dokument (`schema_version: 1`, snake_case) mit Valibot; die ID folgt `profileIdSchema`, die Adresse `participantSchema`.
- [ ] Der Leser liefert je Datei einen Kontakt oder einen Eintrag mit `reason` aus einer geschlossenen Menge (`invalid-frontmatter`, `id-mismatch`, `agent-missing`, `duplicate-agent`, `too-large`); ungültige Einzelfelder fallen auf Vorgaben zurück.
- [ ] Verwaiste Agentenverweise werden gegen die gelesenen Agentenprofile erkannt.
- [ ] Änderungen im Ordner kommen ohne Neustart im Renderer an (vorhandener Watcher der Umgebung).
- [ ] Fixtures unter `fixtures/kontakte/`, Unit-Tests unter `tests/unit/` für gültige, fehlerhafte, verwaiste und doppelte Kontakte.

## Comments

- 19.12.2026 · Probebau auf `feature/kontakte-02` angehalten: Der Nutzer klärt zuerst die Anforderungen, gebaut wird danach. Am selben Tag verworfen; der Bau beginnt neu.
