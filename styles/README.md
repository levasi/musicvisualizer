# Styles (SCSS)

Custom SCSS design system. Tailwind is not used — style elements through descriptive classes.

## Layout

```
styles/
  main.scss                 # entry (imported from app/layout.tsx)
  _tokens.scss              # CSS custom properties (light / .dark)
  _mixins.scss              # breakpoints, focus-ring, truncate
  _base.scss                # reset + body
  components/
    _button.scss            # .ui-btn (components/ui/button.tsx)
    _control-modifiers.scss # .ui-input-sm / .ui-input-mono (after form + menu)
  studio/
    _chrome.scss            # preview viewport, studio chrome
    _editor.scss            # editor shell (header, sidebar, canvas rails, project menu)
  studio.scss               # editor + admin entry (imported from those routes only)
```

Component styles live next to the component, not here:

```
components/home/HomeHero/
  HomeHero.tsx
  HomeHero.module.scss
```

## Conventions

1. **Tokens first** — use `var(--primary)`, `var(--space-3)`, etc. Do not hard-code theme colors in components.
2. **No BEM** — global classes are short and hyphenated: `.ui-btn`, `.ui-btn-ghost`.
   Write every class name in full in SCSS (`.ui-btn-ghost { … }`, not `&-ghost` inside `.ui-btn`) so names are greppable.
3. **CSS modules by default** — a component's styles go in `Foo/Foo.module.scss` beside `Foo/Foo.tsx`,
   with camelCase class names (`styles.logoIcon`). Global SCSS is only for tokens, base, utilities and the
   `components/ui/*` primitives. When two components need the same styles, extract a component
   (e.g. `LayerTypeCard`) instead of sharing a global class.
   - To override a global primitive, pair with its class for specificity: `.card:global(.ui-btn-outline)`.
   - Components under the editor's `next/dynamic` tree: also import their module in `app/editor/page.tsx`
     (dev HMR can drop runtime-injected module CSS).
   - Components mounted from root-layout providers ship their CSS on every route; lazy-load them to avoid that.
4. **No inline Tailwind utility classes** — give the element a descriptive class and style it in SCSS.
5. **`cn()`** — still fine for combining class strings; stop relying on `tailwind-merge` behavior for new styles.

## Button API

`components/ui/button.tsx` maps `variant` / `size` props → `.ui-btn-*` classes (see `_button.scss`).

## Migration order (suggested)

1. Auth + header chrome ✅
2. Remaining `components/ui/*` ✅ (button, form, overlay, menu, card)
3. Editor shell ✅ (header, sidebar, canvas rails, playback chrome, project menu, AuthNav)
4. Feature panels ✅ (audio, layers, export, tour, inspectors, dialogs)
5. Home / marketing surface ✅
6. Admin / docs / design-system ✅
7. Remove inline Tailwind utility classNames ✅

### UI class map

| Component | Classes |
|-----------|---------|
| Button | `.ui-btn`, `.ui-btn-ghost`, `.ui-btn-sm`, … |
| Input / Textarea | `.ui-input`, `.ui-textarea` |
| Label / Checkbox | `.ui-label`, `.ui-checkbox` |
| Badge | `.ui-badge`, `.ui-badge-outline`, … |
| Slider | `.ui-slider`, `-track`, `-range`, `-thumb` |
| Dialog / Alert | `.ui-overlay`, `.ui-dialog`, `-header`, `-footer` |
| Tooltip | `.ui-tooltip` |
| Dropdown / Select | `.ui-menu`, `.ui-select-trigger`, … |
| Card | `.ui-card`, `-header`, `-title`, … |

## Sass setup

`sass` is a devDependency. `next.config.ts` sets `sassOptions.includePaths` to `styles/` so files can `@use 'mixins'`.
