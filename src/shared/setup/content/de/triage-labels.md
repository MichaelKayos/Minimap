# Triage-Labels

Die Skills sprechen von fünf festen Triage-Rollen. Diese Datei ordnet sie den Status-Wörtern zu, die der Tracker dieses Projekts verwendet.

| Label in den Skills | Label in unserem Tracker | Bedeutung                                    |
| ------------------- | ------------------------ | -------------------------------------------- |
| `needs-triage`      | `needs-triage`           | Muss noch eingeschätzt werden                |
| `needs-info`        | `needs-info`             | Wartet auf fehlende Angaben                  |
| `ready-for-agent`   | `ready-for-agent`        | Vollständig beschrieben, ein Agent kann bauen |
| `ready-for-human`   | `ready-for-human`        | Braucht einen Menschen                       |
| `wontfix`           | `wontfix`                | Wird nicht umgesetzt                         |

Neben den fünf Rollen bekommt ein Ticket in Arbeit `Status: claimed` und ein fertiges `Status: resolved` (siehe „Tickets abschließen“ in `issue-tracker.md`). Schließt das Board ein Ticket, bleibt der vorige Status im Frontmatter-Feld `resolved_from`; „Wieder öffnen“ holt ihn zurück. Ohne das Feld wird ein wieder geöffnetes Ticket `needs-triage`.

Ein archiviertes Ticket bekommt `Status: archived`; der vorige Status bleibt im Feld `archived_from`, Wiederherstellen holt ihn zurück. An archivierten Tickets wird nicht gearbeitet. Ein archiviertes Ticket, das `resolved` war, blockiert nichts mehr; jedes andere archivierte Ticket schon.

Ein Feature, das nicht weiter verfolgt wird, wird eingestellt: Seine `spec.md` bekommt `Status: sunset` und optional eine Zeile `Sunset reason:`. Seine offenen Tickets werden `wontfix` mit einer Notiz unter `## Comments` und behalten ihren vorigen Status im Feld `sunset_from`. In einem eingestellten Feature beginnt keine neue Arbeit. Wiederbeleben setzt `Status: active`; wird es unter „Bearbeiten“ mit der Option wiederbelebt, die Tickets wieder zu öffnen, bekommt jedes Ticket, das noch `wontfix` ist und `sunset_from` hat, seinen Status zurück, und das Feld fällt weg.

`needs-triage`- und `needs-info`-Tickets werden eingeschätzt, nicht gebaut: Eine Session daran triagiert oder fragt nach den fehlenden Angaben, und das Board hält sie in der Spalte ihres Status, egal was `stage` sagt. Ein Ticket in der Spalte zum Nachprüfen bekommt eine Review-Session, die Commit, Kriterien und Belege prüft und ein Urteil abgibt. Bis der Nutzer entscheidet, bleibt das Ticket in der Prüfspalte.

Nennt ein Skill eine Rolle (etwa „setze das Label für AFK-bereit“), nimm das passende Wort aus der Tabelle.

Passe die Spalte „Label in unserem Tracker“ an, wenn das Projekt andere Wörter verwendet.
