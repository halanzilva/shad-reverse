# Proposed Internal Theme Engine

## Design Goal

Replace direct dependence on shadcn Create presets with an internal compiler that:

- preserves shadcn-compatible outputs
- supports app presets like `clientor` and `blitzhub`
- supports tenant branding overrides
- supports enterprise overrides
- keeps parameter meaning explicit instead of coupling everything to opaque preset codes

## Recommended Layer Model

Order of application:

1. `systemBase`
   - fixed compatibility defaults
   - output contract for `components.json`, `globals.css`, font imports, and dependency sets

2. `appPreset`
   - product-level identity
   - example: `clientor`, `blitzhub`
   - owns defaults for style family, semantic theme family, chart family, nav style, radius, fonts, icons

3. `tenantBrand`
   - tenant-specific logo, brand hue, optional brand neutrals, chart palette preference

4. `enterpriseOverride`
   - explicit per-customer exceptions
   - can override any semantic token or compiler field

5. `runtimeMode`
   - light/dark resolution at runtime

Effective theme:

`effectiveTheme = merge(systemBase, appPreset, tenantBrand, enterpriseOverride)`

## Internal Theme Schema

```json
{
  "engineVersion": 1,
  "base": {
    "library": "radix",
    "style": "nova",
    "rtl": false
  },
  "icons": {
    "library": "lucide"
  },
  "typography": {
    "bodyFont": "inter",
    "headingFont": "inherit",
    "monoFont": "geist-mono"
  },
  "shape": {
    "radiusScale": "default"
  },
  "navigation": {
    "menuColor": "default",
    "menuAccent": "subtle"
  },
  "colorSystem": {
    "neutralScale": "neutral",
    "semanticTheme": "neutral",
    "chartTheme": "neutral"
  },
  "tokens": {
    "light": {},
    "dark": {},
    "themeInline": {}
  },
  "meta": {
    "sourcePreset": "clientor"
  }
}
```

## Compiler Outputs

### 1. Generator Config Output

Compile to `components.json`:

- `style`
- `tailwind.baseColor`
- `iconLibrary`
- `rtl`
- `menuColor`
- `menuAccent`

Rule:

- store only fields that downstream shadcn CLI or registry items actually read
- do not overload `components.json` with tenant-only metadata

### 2. Token Output

Compile to semantic token groups:

- core semantic:
  - `background`, `foreground`, `card`, `popover`
- action:
  - `primary`, `secondary`, `accent`, `destructive`, `ring`
- form:
  - `border`, `input`
- analytics:
  - `chart-1` to `chart-5`
- navigation:
  - `sidebar`, `sidebar-foreground`, `sidebar-primary`, `sidebar-accent`, `sidebar-border`, `sidebar-ring`
- shape:
  - `radius`
- typography:
  - `font-sans`, `font-heading`, `font-mono`

### 3. Framework Integration Output

Compile to framework-specific font setup:

- Next.js `app/layout.tsx` imports and variables
- non-Next fallback package imports if needed

### 4. Dependency Output

Compile dependency sets from explicit choices:

- base library dependency set
- icon library package
- optional font-source packages for non-Next targets

## Token Strategy

Use semantic tokens as the durable contract.

Do not store raw preset names as your only state.

Recommended split:

- source choices
  - `semanticTheme = blue`
  - `chartTheme = blue`
  - `menuAccent = bold`
- compiled tokens
  - `--primary`
  - `--chart-1`
  - `--accent`

This gives you:

- stable app-level authoring
- tenant overrides on semantic intent
- enterprise overrides on exact tokens when needed

## Layer Merge Rules

Use deterministic merge semantics:

- scalar compiler fields: last writer wins
- token maps: merge by token name
- light and dark tokens: merged independently
- protected fields:
  - `base.library`
  - `base.style`
  - `icons.library`
  - may require a rebuild/migration, not just runtime CSS replacement

Recommended policy tiers:

- runtime-safe overrides
  - color tokens
  - chart tokens
  - radius
  - menu accent
- build-time overrides
  - base library
  - style family
  - icon library
  - rtl
  - font loader setup

## Recommended Parameter Classes

### Class A: Pure Token Parameters

Safe to override per tenant at runtime or compile time:

- `semanticTheme`
- `chartTheme`
- `radiusScale`
- `menuAccent`

### Class B: Config And Codegen Parameters

Require build-time regeneration or explicit migration:

- `base.library`
- `style`
- `iconLibrary`
- `rtl`
- `bodyFont`
- `headingFont`

### Class C: Compatibility Parameters

Treat cautiously until fully reimplemented:

- `baseColor`
- any preset branch that changes more than its label suggests

## Suggested Internal Dictionary Shape

```json
{
  "theme": {
    "class": "pure-token",
    "componentsJson": [],
    "cssVars": [
      "--primary",
      "--primary-foreground",
      "--secondary",
      "--secondary-foreground",
      "--sidebar-primary",
      "--sidebar-primary-foreground"
    ],
    "artifacts": ["app/globals.css"]
  },
  "iconLibrary": {
    "class": "config-and-codegen",
    "componentsJson": ["iconLibrary"],
    "cssVars": [],
    "artifacts": ["components.json", "package.json"]
  }
}
```

## Implementation Plan

1. Freeze the observed compatibility contract.
2. Represent theme state in your own schema, not shadcn preset codes.
3. Build a compiler that emits:
   - `components.json`
   - CSS token blocks
   - framework font wiring
   - dependency set changes
4. Add fixture-based snapshot tests using the analysis script outputs.
5. Treat shadcn Create as a reference implementation, not the source of truth.

## Practical Recommendation

For your SaaS platform:

- define one internal preset per app
  - `clientor.default`
  - `blitzhub.default`
- let tenant branding override only Class A parameters by default
- unlock Class B overrides only for enterprise plans or explicit rebuild flows
- persist both:
  - authoring inputs
  - compiled token outputs

That split keeps tenant branding safe while still allowing exact shadcn-compatible artifact generation.
