# 107: `CI grün` ist Pflicht vor dem Merge

**What to build:** Das Ruleset von `main` verlangt `CI grün`; ein roter oder nicht geprüfter PR lässt sich nicht mergen.

**Type:** task

**Blocked by:** 97, 99

**Status:** needs-triage

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 4

**Anforderungen:** A6

Einstellung auf GitHub, nur der Eigentümer des Repositorys kann sie setzen. Der Name muss nach 99 feststehen.

## Abnahmekriterien

- [ ] Das Ruleset `main` enthält `CI grün` als Pflichtprüfung
  - Prüfung: critical · `gh api repos/MichaelKayos/Minimap/rules/branches/main` · manual
- [ ] Ein bereiter PR mit laufendem oder rotem `CI grün` ist nicht mergebar
  - Prüfung: critical · Probe an einem PR · manual
- [ ] `checks.yml` und `docs/electron-testing.md` beschreiben, was eingestellt ist
  - Prüfung: review · Text gelesen · manual

## Comments
