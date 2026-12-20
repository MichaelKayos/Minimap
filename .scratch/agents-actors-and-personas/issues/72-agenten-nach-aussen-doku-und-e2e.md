# 72: Agenten nach außen dokumentieren und durchspielen

**What to build:** Nachtrag zu ADR 0028, Zusage in `PRODUCT.md`, Glossar, und eine E2E-Journey: Profil anlegen, für die Werkzeuge speichern, von Hand ändern (*abweichend*), aktualisieren, entfernen.

**Type:** feature

**Blocked by:** 70, 71

**Status:** needs-info — ADR 0041 erst beschließen

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] ADR 0028 „Was unberührt bleibt“ verweist auf ADR 0041; `PRODUCT.md` nennt die Ausnahme; ADR 0041 beschlossen.
- [ ] `GLOSSARY.md`: Eintrag **Agenten-Kopie** (die erzeugte Datei eines Agenten für ein Werkzeug) mit ihren Zuständen.
- [ ] E2E nach `docs/e2e-teststrategie.md` unter dem passenden Job; ein Agent mit eigenem Namen des Nutzers in `.claude/agents/` bleibt unberührt.
- [ ] Offene Frage 4 (`ENVIRONMENT.md` nennt die Agenten) entschieden und, wenn ja, umgesetzt.
