# 72: Agenten nach außen dokumentieren und durchspielen

**What to build:** Nachtrag zu ADR 0028, Zusage in `PRODUCT.md`, Glossar, und eine E2E-Journey: Profil anlegen, für die Werkzeuge speichern, von Hand ändern (*abweichend*), aktualisieren, entfernen.

**Type:** task

**Blocked by:** 70, 71

**Status:** ready-for-agent

Plan: [Agenten nach außen](../specs/agenten-nach-aussen.md) · G1 bis G15 · `docs/adr/0028-…`, `PRODUCT.md`, `GLOSSARY.md`, `docs/e2e-teststrategie.md`

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] ADR 0028 „Was unberührt bleibt“ verweist auf ADR 0041; `PRODUCT.md` nennt die Ausnahme.
  - Prüfung: review · Diff der Doku · manual
- [ ] `GLOSSARY.md`: Eintrag **Agenten-Kopie** (die erzeugte Datei eines Agenten für ein Werkzeug) mit ihren Zuständen.
  - Prüfung: review · Diff von `GLOSSARY.md` · manual
- [ ] E2E nach `docs/e2e-teststrategie.md` unter dem passenden Job; ein Agent mit eigenem Namen des Nutzers in `.claude/agents/` bleibt unberührt.
  - Prüfung: standard · E2E-Journey, `--affected` grün · manual

## Comments

20.12.2026 · Grilling G1 bis G15 angenommen. Übergabe an den Autopilot; wartet auf 71.
