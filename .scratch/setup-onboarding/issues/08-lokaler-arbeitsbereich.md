# 08: Lokal einrichten und in der eigenen Arbeitskopie beginnen

**What to build:** Im interaktiven Entwurf für Nordlicht prüfen wir, ob sich vor dem ersten Klick der geschützte Projektordner und die persönliche Arbeitskopie unterscheiden lassen.

**Type:** prototype

**Status:** ready-for-human

## Abnahmekriterien

- [ ] Der Projektordner bleibt als geschütztes `main` sichtbar. Der lokale Name bestimmt den Zweig `workspace/<name>` und den separaten Arbeitsordner.
  - Prüfung: review · Ein Namenswechsel ändert nur die persönliche Vorschau · manual
- [ ] Die Freigabe führt vom Agenten über die persönliche Arbeitskopie zu `main`. Beide Pull Requests sind lokal möglich.
  - Prüfung: review · Die Person benennt die beiden Ziele ohne Git oder Konto · manual
- [ ] Nur ein gültiger Name und ein freier Beispielordner führen zur simulierten Arbeitskopie. Abbrechen verändert nichts.
  - Prüfung: standard · Im belegten Fall bleibt Einrichten gesperrt, ein anderer Name funktioniert · manual

## Comments

[Entwurf und Prüfschritte](../prototype/arbeitsbereich/README.md) · Keine Datei- oder Git-Operationen.
