# 35: Freigegebene Netzaufrufe vermitteln

**What to build:** Leite eine konkret freigegebene Anfrage durch den Host. Nutze einen simulierten Transport und die Rechte aus 10.

**Type:** task

**Blocked by:** 10

**Status:** needs-triage

Plan: [Q31–32, Q81](../specs/entscheidungen.md) · [Auftrag 35](../specs/uebergabe.md#auftrag-35) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Die Anfrage zeigt Zweck, Methode, Ziel und Daten. Einmalrechte werden atomar verbraucht.
- [ ] Tests blockieren fremde Zielwechsel, unerlaubte Weiterleitungen, lokale Adressen und widerrufene Rechte. Keine impliziten Cookies oder Zugangsdaten.
- [ ] Offline bleibt der letzte Stand lesbar. Keine allgemeine Netzwerkfreigabe für die Gastseite.

## Comments
