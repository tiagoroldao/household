# UI

The household's apps look like one product: same tokens, same base components. They are used mostly on a phone, often one-handed. The design is **not settled yet** and will be reworked; the styling is set up so that a redesign touches as few files as possible.

## How styling works

- **Tokens, one file.** `packages/ui/css/tokens.css` defines every colour (light and dark), the radius and the fonts, as CSS variables, and exposes them to Tailwind v4 (`bg-card`, `text-muted-foreground`, `border-border`, `bg-chart-3`…). Tailwind's own palette is cleared: `text-red-600` doesn't exist. Each app's `inertia/css/app.css` imports it, may override the brand tokens (`--primary`, `--secondary`, `--accent`, `--ring`) and may add its own (Basket: `--price-up`, `--price-down`).
- **No hard-coded colours.** ESLint (`household/no-hard-coded-colours`, from `@household/config`) refuses hex values, colour functions, palette and arbitrary colours in `inertia/`. Add a token instead.
- **Base components** in `packages/ui/components/` (Button, Card, Input, Select, Textarea, Checkbox, Field, Badge, List and ListRow, Section, EmptyState, Bar), imported as `@household/ui/components/button.vue`. Their variants live in `packages/ui/variants.ts` (class-variance-authority), so a link can look like a button: `buttonVariants({ variant: 'outline' })`, or `<Button :as="Link">`. Each app's CSS has `@source` pointing at the package so Tailwind sees their classes.
- **App components** in each app's `inertia/components/` (Page, FlashToasts; Basket's StatusBadge, PriceChart…) are built from the base ones.
- **Pages** compose components and use Tailwind for layout only (flex, grid, gap, spacing). A look that repeats belongs in a component, not in pages.

Token names follow shadcn-vue's (`background`, `card`, `primary`, `muted-foreground`, `destructive`, `ring`…), so its components can be copied in when the design needs richer pieces (dialogs, sheets, comboboxes).

## Redesigning

1. Change the tokens in `packages/ui/css/tokens.css` (colours, radius, fonts).
2. Restyle the base components in `packages/ui/components/`.
3. Only then touch pages, for layout.

## Conventions

- Mobile first: one column (`max-w-xl`), controls at least 40px tall, inputs at 16px on phones (no zoom on focus).
- Native controls (select, checkbox, file input with `capture`) work best on phones.
- Every input has a label (`Field`), errors under the field, and `aria-invalid` when wrong.
- Numbers in columns use `tabular`.
- Every app links back to the hub (its layout's "Household" link, `hubUrl` shared prop) and signs out through `/auth/logout`.

## Basket

- The tab bar at the bottom (`apps/basket/inertia/layouts/app.vue`).
- Prices: `text-price-up` for a rise (bad news), `text-price-down` for a drop.
- Statuses show through `StatusBadge`, from the labels in `shared/statuses.ts`.
