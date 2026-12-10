# Moving rules into the design system

Each item is a trap a past pass fell into or caught only through `cmp`.

## Weight and order

- **Load order flips ties.** `main.ts` imports `styles.css` first, so a component rule of equal specificity always wins over `styles/`. A rule that used to sit globally in a lazily loaded parent (`WorkflowView.vue`) loaded *last* and won those ties. After moving it, look for component rules on the same elements that set the same properties: they now take effect (example: `align-items: flex-start` in `TicketSessionItem.vue` had been dead and suddenly applied). Delete such dead declarations so the screen stays the same.
- **Keep the weight.** Count specificity before and after. A former global `.workflow-dialog .x` (0,2,0) that becomes scoped gains the scope attribute (+0,1,0) and starts beating consumers' rules; write it `:where(.workflow-dialog) .x` to keep the old weight.
- **Defaults weigh nothing.** Element defaults (fields, `select`) go in `:where(...)` so any component rule wins (`styles/fields.css`).
- **Generic names only under a frame class.** `.field`, `.hint`, `.error`, `.actions`, `.notice` mean different things in different views. Globally they stand only under the class of their frame (`.form-dialog .field`, `.modal-dialog .actions`, `.page .notice`), never bare.
- **Min-height, not height,** when a component shrinks the element in narrow layouts (`.button.square` keeps `min-height: 30px`; `SessionHeader.vue` lowers it).

## Scope and loading

- **Scoped styles reach a child's root,** through nested roots too: `TemplatePicker` → `WorkflowDialog` → `ModalDialog` → `<dialog>`. A root's width or display can be scoped in the component that renders it. Slot content carries the scope of the component that wrote it, not of the one rendering the slot.
- **A view's parts sharing rules** get a `.css` beside them, imported by the parent after its other imports (`ticket-sections.css`, `choice-list.css`). It keeps the rules lazy and their order unchanged.
- **The entry budget counts `styles/`.** Moving CSS out of a lazily loaded view makes the start heavier; `npm run budget` shows by how much.

## Values and markup

- **Near-misses are decisions.** Keep the old value per component, or unify and list the visible change; never unify silently.
- **Variants that look different on purpose stay separate classes** (`.key-hint` keycap vs `.menu-shortcut` plain text) rather than one class with overrides.
- **No `data:` URLs in CSS.** The CSP (`img-src 'self' blob:`) blocks them, and Vite inlines small assets as `data:`. Draw small shapes with gradients (the `select` chevron in `fields.css`).
- **Fixed colours and fonts only in `styles/tokens.css`**; `tests/lint/gestaltung.test.ts` fails otherwise. Add a token instead.
- **SSR tests match markup.** A new class changes `class="..."` strings in `tests/unit/**/*.ssr.test.ts` and inline `toMatch` patterns. Vue SSR writes dynamic classes before static ones (`class="epic-id page-title"`).

## Preview

- A blank page with `Cannot read properties of undefined (reading 'host')` after edits: stop and restart the preview server, then reload `127.0.0.1:5174`.
- Steps that click through views need waits; a cold server after a restart needs longer ones. Repeat `cmp` when a view reports "fehlt jetzt" for everything.
