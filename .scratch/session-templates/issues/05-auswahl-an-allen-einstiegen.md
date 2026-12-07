# 05: Vorlagen-Auswahl an allen Einstiegen

**What to build:** Ticket-Karte, Bug-Karte, „Neues Feature“, „Neue Session“ im Feature, „Neues Ticket“ und „Neuer Bug“ bekommen einen Split-Button: Klick startet die Standard-Vorlage, der Pfeil öffnet einen Dialog mit Vorlagenliste und bearbeitbarer Vorschau.

**Type:** task

**Blocked by:** 03

**Status:** needs-triage

## Abnahmekriterien

- [ ] An allen sechs Einstiegen startet ein einfacher Klick die Standard-Vorlage des Einstiegs. Der Knopf ist mit dem Namen der Standard-Vorlage beschriftet, ohne weiteren Text (in den Anlegen-Dialogen mit „Anlegen + “ davor).
- [ ] Der Pfeil öffnet einen Dialog mit den Vorlagen dieses Einstiegs (mit Kennzeichnung „Repo“/„Lokal“) und einer Vorschau des fertigen Prompts mit eingesetzten Platzhaltern.
- [ ] Eine Karte vom Typ `bug` bietet nur Vorlagen des Einstiegs „Bug-Ticket“ an, andere Karten nie eine reine Bug-Vorlage.
- [ ] Aus einem Dialog („Neues Ticket“, „Neuer Bug“, „Neues Feature“) geöffnet, liegt die Auswahl über diesem Dialog und ist bedienbar; Abbrechen und Escape führen zurück in den Dialog.
- [ ] Der Prompt lässt sich im Dialog für diese eine Session ändern; die Vorlage bleibt unverändert.
- [ ] Beim Start wandert das Ticket in die Zielspalte der Vorlage; diese ersetzt das globale `sessionTarget`.
- [ ] Tests decken Auswahl der Standard-Vorlage, Vorschau und Zielspalte ab.

## Comments
