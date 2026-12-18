# 24: Autopilot auf gemeinsamen Ablauf abbilden

**What to build:** Die einfache Aktivierung nutzt die gemeinsame Ablaufsteuerung und eine kopierbare Vorlage. Der Wächter und der Workflow beanspruchen ein Ticket höchstens einmal.

**Type:** task

**Blocked by:** 19, 20, 21, always-on-agents/04, always-on-agents/08

**Status:** needs-triage

[Entscheidungen](../spec.md) · Q43, Q47–49, Q77 · [Lieferplan](../specs/umsetzung.md) · [Freigegebener Entwurf](../prototype/workflows/clickdummy.html)

## Abnahmekriterien

- [ ] Die einfache Aktivierung nutzt die gemeinsame Ablaufsteuerung und eine kopierbare Vorlage. Der Wächter und der Workflow beanspruchen ein Ticket höchstens einmal.
- [ ] Bei deaktivierter Automatik bleiben laufende Sessions erhalten. Verwaiste Arbeit fordert Abgleich.
- [ ] Die Referenzstrecke endet im Review ohne automatischen Merge. Wiederanlauf und konkurrierender Start sind getestet.
- [ ] Automatisierte Tests belegen den Erfolgsfall und mindestens einen Fehler- oder Grenzfall der beschriebenen Funktion.

## Comments

12.12.2026 · Zurückgestellt. Die benötigte Integration always-on-agents/04, always-on-agents/08 ist im Ausgangsstand noch nicht freigegeben.
