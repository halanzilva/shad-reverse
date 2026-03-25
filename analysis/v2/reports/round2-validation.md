# Round 2 Validation

This report supplements the first-pass discovery artifacts. It does not replace them.

## Frozen Baseline

- Template: `next`
- Baseline repeat changed files: none
- Baseline repeat changed css vars: none

## baseColor

- Summary confidence: `observed`
- Conclusion: baseColor validity must be treated as endpoint-context specific. Values should not be considered generator-safe solely because they are exported by the package.

- `neutral`: `observed-valid` | next:observed-valid(200), vite:observed-valid(200)
- `stone`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `zinc`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `gray`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `mauve`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `olive`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `mist`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)
- `taupe`: `observed-invalid` | next:observed-invalid(400), vite:observed-invalid(400)

## fontHeading

- Classification: `preset branch selector`
- Confidence: `observed`
- Summary: With a frozen baseline, fontHeading repeatably changes both typography wiring and a broader token bundle.

## Pairwise Interactions

- `theme_x_menuAccent`: `additive` | artifacts: app/globals.css, components.json | tokens: --accent, --accent-foreground, --primary, --primary-foreground, --secondary, --secondary-foreground, --sidebar-primary, --sidebar-primary-foreground
- `theme_x_menuColor`: `additive` | artifacts: app/globals.css, components.json | tokens: --primary, --primary-foreground, --secondary, --secondary-foreground, --sidebar-primary, --sidebar-primary-foreground
- `style_x_fontHeading`: `additive` | artifacts: app/globals.css, app/layout.tsx, components.json | tokens: --accent, --accent-foreground, --background, --border, --card, --card-foreground, --chart-1, --chart-2, --chart-3, --chart-4, --chart-5, --color-accent, --color-accent-foreground, --color-background, --color-border, --color-card, --color-card-foreground, --color-chart-1, --color-chart-2, --color-chart-3, --color-chart-4, --color-chart-5, --color-destructive, --color-foreground, --color-input, --color-muted, --color-muted-foreground, --color-popover, --color-popover-foreground, --color-primary, --color-primary-foreground, --color-ring, --color-secondary, --color-secondary-foreground, --color-sidebar, --color-sidebar-accent, --color-sidebar-accent-foreground, --color-sidebar-border, --color-sidebar-foreground, --color-sidebar-primary, --color-sidebar-primary-foreground, --color-sidebar-ring, --destructive, --font-heading, --font-sans, --foreground, --input, --muted, --muted-foreground, --popover, --popover-foreground, --primary, --primary-foreground, --radius, --radius-2xl, --radius-3xl, --radius-4xl, --radius-lg, --radius-md, --radius-sm, --radius-xl, --ring, --secondary, --secondary-foreground, --sidebar, --sidebar-accent, --sidebar-accent-foreground, --sidebar-border, --sidebar-foreground, --sidebar-primary, --sidebar-primary-foreground, --sidebar-ring
- `base_x_style`: `additive` | artifacts: components.json, package.json | tokens: none
- `baseColor_x_theme`: `uncertain` | artifacts: none | tokens: none
- `chartColor_x_theme`: `additive` | artifacts: app/globals.css | tokens: --chart-1, --chart-2, --chart-3, --chart-4, --chart-5, --primary, --primary-foreground, --secondary, --secondary-foreground, --sidebar-primary, --sidebar-primary-foreground
- `radius_x_style`: `additive` | artifacts: app/globals.css, components.json | tokens: --radius
- `font_x_fontHeading`: `additive` | artifacts: app/globals.css, app/layout.tsx | tokens: --accent, --accent-foreground, --background, --border, --card, --card-foreground, --chart-1, --chart-2, --chart-3, --chart-4, --chart-5, --color-accent, --color-accent-foreground, --color-background, --color-border, --color-card, --color-card-foreground, --color-chart-1, --color-chart-2, --color-chart-3, --color-chart-4, --color-chart-5, --color-destructive, --color-foreground, --color-input, --color-muted, --color-muted-foreground, --color-popover, --color-popover-foreground, --color-primary, --color-primary-foreground, --color-ring, --color-secondary, --color-secondary-foreground, --color-sidebar, --color-sidebar-accent, --color-sidebar-accent-foreground, --color-sidebar-border, --color-sidebar-foreground, --color-sidebar-primary, --color-sidebar-primary-foreground, --color-sidebar-ring, --destructive, --font-heading, --font-sans, --foreground, --input, --muted, --muted-foreground, --popover, --popover-foreground, --primary, --primary-foreground, --radius, --radius-2xl, --radius-3xl, --radius-4xl, --radius-lg, --radius-md, --radius-sm, --radius-xl, --ring, --secondary, --secondary-foreground, --sidebar, --sidebar-accent, --sidebar-accent-foreground, --sidebar-border, --sidebar-foreground, --sidebar-primary, --sidebar-primary-foreground, --sidebar-ring

## Authoring vs Compiled

- Authoring config is the input schema used to describe intent.
- Compiled artifacts are emitted files and token blocks derived from that input.
- See `analysis/v2/authoring-vs-compiled.json` for the explicit contract split.
