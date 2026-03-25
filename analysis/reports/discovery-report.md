# shadcn Create Theme Reverse Engineering

## Scope

Generated with real `shadcn init` runs against the `next` template using one-at-a-time preset diffs.

## Discovered Parameters

### base

- Values: `radix`, `base`
- Tested diff value: `base`
- Changed files: `components.json`, `package.json`
- Changed CSS vars: none
- Changed components.json fields: `style`
- Scope: component-library

### style

- Values: `nova`, `vega`, `maia`, `lyra`, `mira`
- Tested diff value: `vega`
- Changed files: `components.json`
- Changed CSS vars: none
- Changed components.json fields: `style`
- Scope: scaffold

### baseColor

- Values: `neutral`, `stone`, `zinc`, `gray`, `mauve`, `olive`, `mist`, `taupe`
- Tested diff value: `stone`
- Generator result: rejected
- Error: Failed to scaffold scenario "baseColor-stone".  Something went wrong. Please check the error below for more details. If the problem persists, please open an issue on GitHub.  request to https://ui.shadcn.com/init?base=radix&style=nova&baseColor=stone&theme=neutral&iconLibrary=lucide&font=inter&rtl=false&menuAccent=subtle&menuColor=default&radius=default&chartColor=neutral&preset=bIAKK8&template=next&track=1 failed, reason: getaddrinfo ENOTFOUND ui.shadcn.com
- Scope: generator-rejected

### theme

- Values: `neutral`, `stone`, `zinc`, `gray`, `amber`, `blue`, `cyan`, `emerald`, `fuchsia`, `green`, `indigo`, `lime`, `orange`, `pink`, `purple`, `red`, `rose`, `sky`, `teal`, `violet`, `yellow`, `mauve`, `olive`, `mist`, `taupe`
- Tested diff value: `blue`
- Changed files: `app/globals.css`
- Changed CSS vars: `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`
- Changed components.json fields: none
- Scope: global-theme

### iconLibrary

- Values: `lucide`, `hugeicons`, `tabler`, `phosphor`, `remixicon`
- Tested diff value: `tabler`
- Changed files: `components.json`, `package.json`
- Changed CSS vars: none
- Changed components.json fields: `iconLibrary`
- Scope: icon-system

### font

- Values: `inter`, `noto-sans`, `nunito-sans`, `figtree`, `roboto`, `raleway`, `dm-sans`, `public-sans`, `outfit`, `jetbrains-mono`, `geist`, `geist-mono`, `lora`, `merriweather`, `playfair-display`, `noto-serif`, `roboto-slab`, `oxanium`, `manrope`, `space-grotesk`, `montserrat`, `ibm-plex-sans`, `source-sans-3`, `instrument-sans`
- Tested diff value: `figtree`
- Changed files: `app/layout.tsx`
- Changed CSS vars: none
- Changed components.json fields: none
- Scope: typography

### fontHeading

- Values: `inherit`, `inter`, `noto-sans`, `nunito-sans`, `figtree`, `roboto`, `raleway`, `dm-sans`, `public-sans`, `outfit`, `jetbrains-mono`, `geist`, `geist-mono`, `lora`, `merriweather`, `playfair-display`, `noto-serif`, `roboto-slab`, `oxanium`, `manrope`, `space-grotesk`, `montserrat`, `ibm-plex-sans`, `source-sans-3`, `instrument-sans`
- Tested diff value: `playfair-display`
- Changed files: `app/globals.css`, `app/layout.tsx`
- Changed CSS vars: `--accent`, `--accent-foreground`, `--background`, `--border`, `--card`, `--card-foreground`, `--chart-1`, `--chart-2`, `--chart-3`, `--chart-4`, `--chart-5`, `--color-accent`, `--color-accent-foreground`, `--color-background`, `--color-border`, `--color-card`, `--color-card-foreground`, `--color-chart-1`, `--color-chart-2`, `--color-chart-3`, `--color-chart-4`, `--color-chart-5`, `--color-destructive`, `--color-foreground`, `--color-input`, `--color-muted`, `--color-muted-foreground`, `--color-popover`, `--color-popover-foreground`, `--color-primary`, `--color-primary-foreground`, `--color-ring`, `--color-secondary`, `--color-secondary-foreground`, `--color-sidebar`, `--color-sidebar-accent`, `--color-sidebar-accent-foreground`, `--color-sidebar-border`, `--color-sidebar-foreground`, `--color-sidebar-primary`, `--color-sidebar-primary-foreground`, `--color-sidebar-ring`, `--destructive`, `--font-heading`, `--font-sans`, `--foreground`, `--input`, `--muted`, `--muted-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--radius`, `--radius-2xl`, `--radius-3xl`, `--radius-4xl`, `--radius-lg`, `--radius-md`, `--radius-sm`, `--radius-xl`, `--ring`, `--secondary`, `--secondary-foreground`, `--sidebar`, `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-ring`
- Changed components.json fields: none
- Scope: typography

### radius

- Values: `default`, `none`, `small`, `medium`, `large`
- Tested diff value: `large`
- Changed files: `app/globals.css`
- Changed CSS vars: `--radius`
- Changed components.json fields: none
- Scope: shape-system

### menuAccent

- Values: `subtle`, `bold`
- Tested diff value: `bold`
- Changed files: `components.json`, `app/globals.css`
- Changed CSS vars: `--accent`, `--accent-foreground`
- Changed components.json fields: `menuAccent`
- Scope: navigation-theme

### menuColor

- Values: `default`, `inverted`, `default-translucent`, `inverted-translucent`
- Tested diff value: `inverted`
- Changed files: `components.json`
- Changed CSS vars: none
- Changed components.json fields: `menuColor`
- Scope: navigation-theme

### rtl

- Values: `false`, `true`
- Tested diff value: `true`
- Changed files: `components.json`
- Changed CSS vars: none
- Changed components.json fields: `rtl`
- Scope: layout-direction

### chartColor

- Values: `neutral`, `stone`, `zinc`, `gray`, `amber`, `blue`, `cyan`, `emerald`, `fuchsia`, `green`, `indigo`, `lime`, `orange`, `pink`, `purple`, `red`, `rose`, `sky`, `teal`, `violet`, `yellow`, `mauve`, `olive`, `mist`, `taupe`
- Tested diff value: `blue`
- Changed files: `app/globals.css`
- Changed CSS vars: `--chart-1`, `--chart-2`, `--chart-3`, `--chart-4`, `--chart-5`
- Changed components.json fields: none
- Scope: global-theme

## Notes

- `chartColor` is present in the preset codec and init URL even though it is not part of the public preset schema shown in the shipped TypeScript types.
- `fontHeading` is encoded in preset codes and can affect CSS/theme output independently from body font selection.
- `components.json` persists `style`, `tailwind.baseColor`, `iconLibrary`, `rtl`, `menuColor`, and `menuAccent` directly.
- Theme-bearing changes primarily materialize in `app/globals.css` through `:root`, `.dark`, and `@theme inline` variables.
