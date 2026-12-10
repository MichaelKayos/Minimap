# 52: Abweichungen von Claude Code sichtbar machen

**What to build:** Abweichungen von Claude Code sichtbar machen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.8, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.4; Review 5.5. **Was:** Die Version von Claude Code steht einmal je Start im Protokoll; unbekannte Arten, Status und Zeilen werden gezählt und protokolliert, ohne Inhalt. Ein Skript zeichnet die Fixtures für eine neue Version neu auf. **Geprüft:** `fixtures/claude-cli/2.1.336/` und `2.1.337/` gibt es, ein Skript dafür nicht.

## Abnahmekriterien

- [ ] Eine erfundene unbekannte Zeile führt zu genau einem Eintrag im Protokoll und ändert die Anzeige nicht.
- [ ] Das Skript ist in `docs/howto/` beschrieben.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
