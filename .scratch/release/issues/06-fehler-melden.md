# 06: Fehler melden: Vorlagen, FAQ und Diagnose-Export

**What to build:** Wer ein Problem hat, findet Vorlagen für Fehler und Wünsche, eine FAQ und einen Diagnose-Export, den er vor dem Teilen ansehen kann und der keine Geheimnisse enthält.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `.github/ISSUE_TEMPLATE/` hat Vorlagen für Fehler und Wünsche; die Fehlervorlage fragt Version, System und Version von Claude Code ab.
- [ ] Eine FAQ beantwortet die häufigsten Fragen zu Installation, Verbindung mit Claude Code und bekannten Einschränkungen.
- [ ] Ein Eintrag im Menü „Diagnose“ erzeugt ein Paket mit App-Version, System, Version von Claude Code und Protokollen; vor dem Speichern zeigt die App, was darin steht.
- [ ] Ein Test belegt, dass Token, Schlüssel und Inhalte von Prompts und Transkripten im Export fehlen.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R10, Testfall A12. Grundlage: Menü „Diagnose“ (`app-rahmen/53`), Absturzberichte (`reliability/11`).
