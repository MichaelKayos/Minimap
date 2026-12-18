# 55: Eine Konsultation genau einmal erlauben

**What to build:** Kann die Person vor der Entscheidung sicher erkennen, welche Daten Sam sehen darf und welche Wirkung sie erlaubt?

**Type:** prototype

**Status:** needs-info

[G1–G4](../spec.md) · [Software-Design und Prüfplan](../specs/agent-runtime.md) · [Framework-Vergleich](../research/agent-runtime/vergleich.md)

## Abnahmekriterien

- [ ] Die Probe zeigt Empfänger, Zweck, Ausschnitt, erlaubte Wirkung, Anbieter und Grenze. Ablehnung löst keinen Versand aus. Eine ältere Interviewfreigabe genügt nicht.
- [ ] Ein zweites Fenster, geänderte Nutzlast, Widerruf, Ablauf und fehlende technische Isolation sind als Gegenbeispiele protokolliert. Die Freigabe ermächtigt zu genau einer Antwort.
- [ ] Eine Antwort zu A2 bleibt an A2 gebunden. Bei A3 kann sie in „Agents und Inbox“ nicht übernommen werden. Das Studio entscheidet über den Inhalt.

## Comments

16.12.2026 · [Leitstelle im gemeinsamen Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents). Offen ist, wie ein abweichender Kontext und ein technisch nicht begrenzbarer Anbieter vor der Freigabe sichtbar werden. Bezug zu [45](45-experten-hinzuziehen.md).
