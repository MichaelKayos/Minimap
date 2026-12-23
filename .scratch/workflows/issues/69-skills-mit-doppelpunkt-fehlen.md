# 69: Skills mit Doppelpunkt in der Beschreibung fehlen im nativen Chat

**What to build:** Elf Projekt-Skills, deren Beschreibung einen Doppelpunkt mit Leerzeichen enthält, fehlen ohne Hinweis in der Auswahl des nativen Chats.

**Type:** bug

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 7 · Einstieg `instructions` in `src/main/adapters/claude-native/project-skills.ts`

## Was passiert

Elf Projekt-Skills, deren Beschreibung einen Doppelpunkt mit Leerzeichen enthält, fehlen ohne Hinweis in der Auswahl des nativen Chats.

Betroffen: continue-pr, contribute-to-pr, live-check, pr-retro, prepare-pr-review, prove-pr-done, release-pr, stage-pr, start-pr, sync-prs, update-pr.

## Was passieren sollte

Die Skills stehen in der Auswahl, oder die App nennt den Grund.

## Abnahmekriterien

- [ ] Ein Test liest jeden Skill unter `.claude/skills/` wie der native Chat und schlägt bei ungültigem Kopf fehl; er besteht nach der Korrektur.
  - Prüfung: standard · Unit-Test · manual
- [ ] Ein Skill mit unlesbarem Kopf erscheint in der Auswahl als nicht verfügbar mit Grund.
  - Prüfung: standard · Komponententest · manual

## Comments

22.12.2026 · Nachgestellt mit dem Paket `yaml`, das die App verwendet: „Nested mappings are not allowed in compact mappings“. In der Oberfläche nicht nachgesehen.
