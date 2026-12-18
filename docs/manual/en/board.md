# The board and Markdown

Why does a text file appear as a card on the workflow board?

## One ticket, two views

Minimap reads ticket files for each feature. The first heading usually supplies the card title. Checking an acceptance criterion on the board turns `[ ]` into `[x]` in the file. This lets you keep the ticket history in version control alongside the project.

## Triage and progress

Triage tells you who can take the task. The column shows how far work has progressed. The **untriaged** status determines the column for your first ticket. Complete triage before dragging the card into another work column.

If the column differs from the one assigned to the status, the board records it in the `stage` field at the top of the file. Choosing a new status clears this field and moves the card to the corresponding column.

## Why review?

A separate review column keeps the handoff visible until a reviewer checks the new greeting against the acceptance criterion.

[Look up ticket fields](fields.md)
