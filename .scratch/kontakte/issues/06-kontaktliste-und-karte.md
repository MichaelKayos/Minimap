# 06: Kontaktliste und Kontaktkarte auf der Inbox-Seite

**What to build:** Eine Liste „Kontakte“ mit Suche auf der Inbox-Seite (später in „Agents und Inbox“) und eine Kontaktkarte mit Name, Rolle, E-Mail, verknüpftem Agenten und dem Profiltext als Markdown.

**Type:** task

**Blocked by:** 01, 02, 03

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V10 · Abgenommener Clickdummy aus 01

## Abnahmekriterien

- [ ] Die Liste zeigt Personen und Agenten mit Initialen, Rolle und Zustand als Wort (*fehlerhaft*, *verwaist*, *doppelt*); der eigene Kontakt ist als „Ich“ markiert.
- [ ] Bei Problemen steht über der Liste eine leise Zeile mit Anzahl je Zustand, die als Filter wirkt; die Reihenfolge bleibt (E9).
- [ ] Die Karte bietet „Bearbeiten“, „Im Editor öffnen“ und „Löschen“; bei verknüpftem Agenten „Agentenprofil öffnen“; „Neuer Chat“ mit dem Kontakt als Empfänger.
- [ ] Leerer Zustand nur mit „Kontakt anlegen“ und „Als Kontakt im Projekt anlegen“ (Inbox-Q27, keine Erklärtexte).
- [ ] Eine E2E-Journey nach `docs/howto/e2e-journey.md` legt einen Kontakt an, findet ihn per Suche und öffnet die Karte.

## Comments
