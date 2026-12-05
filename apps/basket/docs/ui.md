# UI

Basket is used mostly on a phone, often one-handed in a shop. The design is **not settled yet** and will be reworked; the styling is set up so that a redesign touches as few files as possible.

## How styling works

- **Tokens, one file.** `inertia/css/app.css` defines every colour (light and dark), the radius and the fonts, as CSS variables, and exposes them to Tailwind v4 (`bg-card`, `text-muted-foreground`, `border-border`, `text-price-up`, `bg-chart-3`…). Tailwind's own palette is cleared: `text-red-600` doesn't exist.
- **No hard-coded colours.** ESLint (`scripts/eslint/no_hard_coded_colours.js`) refuses hex values, colour functions, palette and arbitrary colours in `inertia/`. Add a token instead.
- **Base components** in `inertia/components/ui/` (Button, Card, Input, Select, Textarea, Checkbox, Field, Badge, List and ListRow, Section, EmptyState, Bar). Their variants live in `variants.ts` (class-variance-authority), so a link can look like a button: `buttonVariants({ variant: 'outline' })`, or `<Button :as="Link">`.
- **App components** in `inertia/components/` (Page, StatusBadge, PriceDelta, PriceChart, ReceiptCapture, FlashToasts) are built from the base ones.
- **Pages** compose components and use Tailwind for layout only (flex, grid, gap, spacing). A look that repeats belongs in a component, not in pages.

Token names follow shadcn-vue's (`background`, `card`, `primary`, `muted-foreground`, `destructive`, `ring`…), so its components can be copied in (`npx shadcn-vue@latest add …`) when the design needs richer pieces (dialogs, sheets, comboboxes).

## Redesigning

1. Change the tokens in `inertia/css/app.css` (colours, radius, fonts).
2. Restyle the base components in `inertia/components/ui/`.
3. Only then touch pages, for layout.

## Conventions

- Mobile first: one column (`max-w-xl`), the tab bar at the bottom (`inertia/layouts/app.vue`), controls at least 40px tall, inputs at 16px on phones (no zoom on focus).
- Native controls (select, checkbox, file input with `capture`) work best on phones.
- Every input has a label (`Field`), errors under the field, and `aria-invalid` when wrong.
- Prices: `text-price-up` for a rise (bad news), `text-price-down` for a drop; numbers in columns use `tabular`.
- Statuses show through `StatusBadge`, from the labels in `shared/statuses.ts`.
