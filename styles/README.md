# Styles (SCSS)

Custom design system replacing Tailwind over time. **Tailwind remains loaded** until remaining screens are migrated.

## Layout

```
styles/
  main.scss                 # entry (imported from app/layout.tsx)
  _tokens.scss              # CSS custom properties (light / .dark)
  _mixins.scss              # breakpoints, focus-ring, truncate
  _base.scss                # reset + body
  components/
    _button.scss            # .ui-btn BEM (components/ui/button.tsx)
    _auth.scss              # login / setup notice
  studio/
    _chrome.scss            # preview viewport, studio chrome
    _editor.scss            # editor shell (header, sidebar, canvas rails, project menu)
  home/
    _page.scss              # marketing home (hero, header, footer, templates, etc.)
```

## Conventions

1. **Tokens first** — use `var(--primary)`, `var(--space-3)`, etc. Do not hard-code theme colors in components.
2. **BEM for shared primitives** — `.ui-btn`, `.ui-btn--ghost`, `.auth-form__error`.
3. **CSS modules for local layouts** — colocate `Foo.module.scss` next to the component when styles are not shared.
4. **No new Tailwind** in files you touch — convert utilities to SCSS in the same PR.
5. **`cn()`** — still fine for combining BEM class strings; stop relying on `tailwind-merge` behavior for new styles.

## Button API

`components/ui/button.tsx` maps `variant` / `size` props → `.ui-btn--*` classes (see `_button.scss`).

## Migration order (suggested)

1. Auth + header chrome ✅
2. Remaining `components/ui/*` ✅ (button, form, overlay, menu, card)
3. Editor shell ✅ (header, sidebar, canvas rails, playback chrome, project menu, AuthNav)
4. Feature panels ✅ (audio, layers, export, tour, inspectors, dialogs)
5. Home / marketing surface ✅
6. Admin / docs / design-system ✅
7. Remove Tailwind packages + `globals.css` Tailwind imports — pending (~28 residual utility classNames)

### UI BEM map

| Component | Classes |
|-----------|---------|
| Button | `.ui-btn`, `.ui-btn--ghost`, `.ui-btn--sm`, … |
| Input / Textarea | `.ui-input`, `.ui-textarea` |
| Label / Checkbox | `.ui-label`, `.ui-checkbox` |
| Badge | `.ui-badge`, `.ui-badge--outline`, … |
| Slider | `.ui-slider`, `__track`, `__range`, `__thumb` |
| Dialog / Alert | `.ui-overlay`, `.ui-dialog`, `__header`, `__footer` |
| Tooltip | `.ui-tooltip` |
| Dropdown / Select | `.ui-menu`, `.ui-select-trigger`, … |
| Card | `.ui-card`, `__header`, `__title`, … |
| Home Page | `.home-page`, `__main` |
| Home Header | `.home-header`, `__logo`, `__nav`, `__actions` |
| Home Hero | `.home-hero`, `__title`, `__accent`, `__lede`, `__actions`, `__badge` |
| Home Footer | `.home-footer`, `__grid`, `__brand`, `__links` |
| Templates | `.home-templates`, `__header`, `__grid` |
| Template Card | `.template-card`, `__container`, `__preview`, `__badge`, `__info`, `__admin` |
| Community | `.home-community`, `.community-card`, `__preview`, `__stats` |
| Why Creators | `.home-why`, `.why-card`, `__title`, `__description` |
| Testimonials | `.home-testimonials`, `.testimonial-card`, `__quote`, `__footer` |
| Aspect Toggle | `.listing-aspect-toggle`, `__group`, `__btn`, `__icon` |

## Sass setup

`sass` is a devDependency. `next.config.ts` sets `sassOptions.includePaths` to `styles/` so files can `@use 'mixins'`.
