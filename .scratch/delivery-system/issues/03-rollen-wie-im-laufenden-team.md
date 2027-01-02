---
stage: verify
---

# 03: Der Team-Skill kennt die heutigen Rollen

**What to build:** `product-team` bringt den Product Owner des Delivery Systems als wählbare Rolle mit und beschreibt Delivery Manager und Agile Coach so, wie der Nutzer sie am 28.12. geklärt hat.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D3

**Anlass:** Die Vorlage sagt, der Delivery Manager verantworte „System, Prozess und Delivery Team“. Seit der Klärung verantwortet er die Ausführung der aktuellen Version. Die Rolle `delivery-system` fehlt.

**Wo:** `.claude/skills/product-team/templates/` (`team.json`, `AUFTRAG.md`, `rollen/`), `SKILL.md` Schritt 1.

**Grenzen:** Schlank bleiben. Der Product Owner ist nur sinnvoll, wenn ein Projekt das System selbst weiterentwickelt; der Skill schlägt ihn darum nicht von sich aus vor. Kein kleineres Team wird dadurch größer.

## Abnahmekriterien

- [x] Die Vorlage `rollen/delivery-system.md` beschreibt Aufgabe und Grenzen wie `.minimap/delivery-system.md`.
  - Prüfung: review · Vergleich beider Texte · manual
  - Beleg: commit · `rollen/delivery-system.md`, verglichen mit „Wer wofür zuständig ist“ in `.minimap/delivery-system.md` · 4be035f80e
- [x] Delivery Manager und Agile Coach sind in `team.json` und in ihren Vorlagen nach D3 beschrieben; keine zwei Rollen beanspruchen dasselbe.
  - Prüfung: review · Lesen aller Rollen nebeneinander · manual
  - Beleg: commit · `team.json`, `rollen/delivery-manager.md` und `rollen/coach.md`; Ausführung, Verbesserung im Betrieb und Weiterentwicklung liegen bei je einer Rolle · 4be035f80e
- [x] Der Skill schlägt das volle und das kleine Team ohne diese Rolle vor und nennt sie als Zusatz mit einem Satz, wann sie sich lohnt.
  - Prüfung: review · Lesen von Schritt 1 · manual
  - Beleg: commit · SKILL.md Schritt 1, „Not proposed, only on request“ mit fertigem Eintrag · 4be035f80e
- [x] Ein Team ohne die Rolle entsteht ohne Verweis auf sie.
  - Prüfung: standard · Test der erzeugten Aufträge · manual
  - Beleg: test · `tests/unit/scripts/product-team.platform.test.ts`, ohne die Rolle nennt kein geprüfter Auftrag sie, mit dem Eintrag aus dem Skill schon · 4be035f80e

## Comments

- 2026-12-28: Gebaut vom Product Owner des Delivery Systems, der Nutzer hat es erlaubt. Unabhängige Prüfung steht aus.
- Wer für Skills, Formate und Regeln zuständig ist, steht in den Aufträgen als eine Angabe: der Product Owner, sonst die Leitung.
- Mit dabei sind die drei P3 aus der Prüfung von B: Dollarzeichen in Rollentexten verstümmeln den Prompt nicht mehr, unsichtbare Zeichen sind dort nicht erlaubt, und der Zweck eines Dokuments ist eine Zeile Text, auch beim Zeigen geprüft.
- Nicht geprüft: Windows, macOS, ein Aufbau mit echten Sessions (Ticket 05).
