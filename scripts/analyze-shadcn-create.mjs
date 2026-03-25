import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
  DEFAULT_PRESET_CONFIG,
  PRESET_BASES,
  PRESET_BASE_COLORS,
  PRESET_CHART_COLORS,
  PRESET_FONTS,
  PRESET_FONT_HEADINGS,
  PRESET_ICON_LIBRARIES,
  PRESET_MENU_ACCENTS,
  PRESET_MENU_COLORS,
  PRESET_RADII,
  PRESET_STYLES,
  PRESET_THEMES,
  encodePreset,
} from "shadcn/preset"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")
const analysisDir = path.join(rootDir, "analysis")
const generatedDir = path.join(analysisDir, "generated")
const snapshotsDir = path.join(analysisDir, "snapshots")
const reportsDir = path.join(analysisDir, "reports")
const shadcnBin = path.join(rootDir, "node_modules", ".bin", "shadcn")
const reuseGenerated = process.env.REUSE_GENERATED === "1"

const template = "next"
const fileWhitelist = [
  "components.json",
  "package.json",
  "app/globals.css",
  "app/layout.tsx",
  "app/page.tsx",
  "components/theme-provider.tsx",
  "lib/utils.ts",
]

const variantPlan = [
  { key: "base", value: "base", cliArgs: ["--base", "base"] },
  { key: "style", value: "vega" },
  { key: "baseColor", value: "stone" },
  { key: "theme", value: "blue" },
  { key: "iconLibrary", value: "tabler" },
  { key: "font", value: "figtree" },
  { key: "fontHeading", value: "playfair-display" },
  { key: "radius", value: "large" },
  { key: "menuAccent", value: "bold" },
  { key: "menuColor", value: "inverted" },
  { key: "rtl", value: true, cliArgs: ["--rtl"] },
  { key: "chartColor", value: "blue" },
]

function main() {
  ensureDir(analysisDir)
  ensureDir(generatedDir)
  ensureDir(snapshotsDir)
  ensureDir(reportsDir)

  const metadata = {
    template,
    defaultPresetConfig: DEFAULT_PRESET_CONFIG,
    visibleParameters: {
      base: PRESET_BASES,
      style: PRESET_STYLES,
      baseColor: PRESET_BASE_COLORS,
      theme: PRESET_THEMES,
      iconLibrary: PRESET_ICON_LIBRARIES,
      font: PRESET_FONTS,
      fontHeading: PRESET_FONT_HEADINGS,
      radius: PRESET_RADII,
      menuAccent: PRESET_MENU_ACCENTS,
      menuColor: PRESET_MENU_COLORS,
      rtl: [false, true],
      chartColor: PRESET_CHART_COLORS,
    },
  }

  const scenarios = [
    { name: "baseline", overrides: {} },
    ...variantPlan.map((variant) => ({
      name: `${variant.key}-${String(variant.value).replaceAll("/", "-")}`,
      overrides: { [variant.key]: variant.value },
      cliArgs: variant.cliArgs ?? [],
    })),
  ]

  const snapshots = {}

  for (const scenario of scenarios) {
    const preset = { ...DEFAULT_PRESET_CONFIG, ...scenario.overrides }
    const presetCode = encodePreset(preset)
    const outputDir = path.join(generatedDir, scenario.name)
    try {
      if (!reuseGenerated || !hasGeneratedProject(outputDir)) {
        scaffoldScenario({
          scenarioName: scenario.name,
          outputDir,
          presetCode,
          cliArgs: scenario.cliArgs ?? [],
        })
      }
      const projectDir = findProjectDir(outputDir)
      snapshots[scenario.name] = createSnapshot({
        projectDir,
        preset,
        presetCode,
        scenarioName: scenario.name,
      })
    } catch (error) {
      snapshots[scenario.name] = {
        scenarioName: scenario.name,
        preset,
        presetCode,
        error: error instanceof Error ? error.message : String(error),
      }
    }

    writeJson(path.join(snapshotsDir, `${scenario.name}.json`), snapshots[scenario.name])
  }

  const baseline = snapshots.baseline
  if (baseline.error) {
    throw new Error(`Baseline generation failed.\n\n${baseline.error}`)
  }

  const impactMap = {}

  for (const variant of variantPlan) {
    const scenarioName = `${variant.key}-${String(variant.value).replaceAll("/", "-")}`
    impactMap[variant.key] = buildImpactEntry({
      key: variant.key,
      value: variant.value,
      baseline,
      variant: snapshots[scenarioName],
    })
  }

  writeJson(path.join(analysisDir, "param-impact-map.json"), impactMap)
  writeJson(path.join(analysisDir, "metadata.json"), metadata)
  writeReport({
    metadata,
    impactMap,
  })
}

function scaffoldScenario({ scenarioName, outputDir, presetCode, cliArgs }) {
  rmSync(outputDir, { recursive: true, force: true })
  ensureDir(outputDir)

  const args = [
    "init",
    "--template",
    template,
    ...cliArgs,
    "--preset",
    presetCode,
    "--yes",
    "--silent",
    "--name",
    scenarioName,
    "--cwd",
    outputDir,
  ]

  const result = spawnSync(shadcnBin, args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: "pipe",
  })

  if (result.status !== 0) {
    throw new Error(
      [
        `Failed to scaffold scenario "${scenarioName}".`,
        result.stdout?.trim(),
        result.stderr?.trim(),
      ]
        .filter(Boolean)
        .join("\n\n")
    )
  }
}

function findProjectDir(outputDir) {
  const children = readdirSync(outputDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(outputDir, entry.name))

  const match = children.find((candidate) =>
    existsSync(path.join(candidate, "components.json"))
  )

  if (!match) {
    throw new Error(`Could not find generated project inside ${outputDir}.`)
  }

  return match
}

function hasGeneratedProject(outputDir) {
  if (!existsSync(outputDir)) {
    return false
  }

  try {
    findProjectDir(outputDir)
    return true
  } catch {
    return false
  }
}

function createSnapshot({ projectDir, preset, presetCode, scenarioName }) {
  const files = {}
  for (const relativePath of fileWhitelist) {
    const absolutePath = path.join(projectDir, relativePath)
    if (existsSync(absolutePath)) {
      files[relativePath] = readFileSync(absolutePath, "utf8")
    }
  }

  const components = JSON.parse(files["components.json"])
  const packageJson = JSON.parse(files["package.json"])
  packageJson.name = "__PROJECT__"
  files["package.json"] = `${JSON.stringify(packageJson, null, 2)}\n`
  const globalsCss = files["app/globals.css"] ?? ""
  const layoutTsx = files["app/layout.tsx"] ?? ""

  return {
    scenarioName,
    projectDir,
      preset,
      presetCode,
    files,
    parsed: {
      components,
      packageJson,
      globalsCssVars: extractCssVars(globalsCss),
      layoutFonts: extractLayoutFonts(layoutTsx),
    },
  }
}

function extractCssVars(source) {
  const blocks = {}
  for (const selector of [":root", ".dark", "@theme inline"]) {
    const body = extractBlock(source, selector)
    blocks[selector] = extractVarMap(body)
  }
  return blocks
}

function extractBlock(source, selector) {
  const index = source.indexOf(selector)
  if (index === -1) {
    return ""
  }

  const openBrace = source.indexOf("{", index)
  if (openBrace === -1) {
    return ""
  }

  let depth = 0
  for (let cursor = openBrace; cursor < source.length; cursor += 1) {
    const char = source[cursor]
    if (char === "{") depth += 1
    if (char === "}") depth -= 1
    if (depth === 0) {
      return source.slice(openBrace + 1, cursor)
    }
  }

  return ""
}

function extractVarMap(blockSource) {
  const matches = blockSource.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)
  return Object.fromEntries(Array.from(matches, (match) => [match[1], match[2].trim()]))
}

function extractLayoutFonts(source) {
  const importMatch = source.match(/import\s+\{([^}]+)\}\s+from\s+"next\/font\/google"/)
  const importedFonts = importMatch
    ? importMatch[1]
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : []

  const variableMatches = Array.from(source.matchAll(/variable:\s*["'](--font-[\w-]+)["']/g), (m) => m[1])
  return {
    importedFonts,
    variables: variableMatches,
  }
}

function buildImpactEntry({ key, value, baseline, variant }) {
  if (variant.error) {
    return {
      testedValue: value,
      presetCode: variant.presetCode,
      error: variant.error,
      changedFiles: [],
      changedCssVars: [],
      cssVarChanges: {},
      changedComponentsJsonFields: [],
      componentsJsonDiff: {},
      packageDiff: {},
      layoutFontDiff: {},
      scope: "generator-rejected",
      inferredArtifacts: [],
    }
  }

  const filesChanged = []
  for (const relativePath of Object.keys({ ...baseline.files, ...variant.files })) {
    if ((baseline.files[relativePath] ?? null) !== (variant.files[relativePath] ?? null)) {
      filesChanged.push(relativePath)
    }
  }

  const cssVarChanges = {}
  for (const selector of [":root", ".dark", "@theme inline"]) {
    cssVarChanges[selector] = diffObject(
      baseline.parsed.globalsCssVars[selector] ?? {},
      variant.parsed.globalsCssVars[selector] ?? {}
    )
  }

  const packageDepsDiff = {
    dependencies: diffObject(
      baseline.parsed.packageJson.dependencies ?? {},
      variant.parsed.packageJson.dependencies ?? {}
    ),
    devDependencies: diffObject(
      baseline.parsed.packageJson.devDependencies ?? {},
      variant.parsed.packageJson.devDependencies ?? {}
    ),
  }

  const componentsDiff = diffObject(baseline.parsed.components, variant.parsed.components)
  const layoutFontDiff = diffObject(baseline.parsed.layoutFonts, variant.parsed.layoutFonts)

  return {
    testedValue: value,
    presetCode: variant.presetCode,
    changedFiles: filesChanged,
    changedCssVars: flattenChangedCssVars(cssVarChanges),
    cssVarChanges,
    changedComponentsJsonFields: Object.keys(componentsDiff),
    componentsJsonDiff: componentsDiff,
    packageDiff: packageDepsDiff,
    layoutFontDiff,
    scope: inferScope(filesChanged, key),
    inferredArtifacts: inferArtifacts(filesChanged, key),
  }
}

function flattenChangedCssVars(cssVarChanges) {
  const vars = new Set()
  for (const selector of Object.keys(cssVarChanges)) {
    for (const name of Object.keys(cssVarChanges[selector])) {
      vars.add(name)
    }
  }
  return Array.from(vars).sort()
}

function inferScope(filesChanged, key) {
  if (key === "base") return "component-library"
  if (key === "theme" || key === "baseColor" || key === "chartColor") return "global-theme"
  if (key === "menuColor" || key === "menuAccent") return "navigation-theme"
  if (key === "font" || key === "fontHeading") return "typography"
  if (key === "iconLibrary") return "icon-system"
  if (key === "radius") return "shape-system"
  if (key === "rtl") return "layout-direction"
  if (filesChanged.some((file) => file.endsWith(".tsx"))) return "codegen"
  return "scaffold"
}

function inferArtifacts(filesChanged, key) {
  const artifacts = new Set(filesChanged)
  if (key === "iconLibrary") artifacts.add("package.json")
  if (key === "theme" || key === "baseColor" || key === "chartColor" || key === "radius") {
    artifacts.add("app/globals.css")
  }
  if (key === "font" || key === "fontHeading") {
    artifacts.add("app/layout.tsx")
    artifacts.add("app/globals.css")
  }
  if (key === "menuColor" || key === "menuAccent" || key === "base" || key === "style" || key === "rtl") {
    artifacts.add("components.json")
  }
  return Array.from(artifacts).sort()
}

function diffObject(before, after) {
  const changed = {}
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])

  for (const key of Array.from(keys).sort()) {
    const left = before?.[key]
    const right = after?.[key]
    const same = JSON.stringify(left) === JSON.stringify(right)
    if (!same) {
      changed[key] = { before: left ?? null, after: right ?? null }
    }
  }

  return changed
}

function writeReport({ metadata, impactMap }) {
  const lines = []
  lines.push("# shadcn Create Theme Reverse Engineering")
  lines.push("")
  lines.push("## Scope")
  lines.push("")
  lines.push(`Generated with real \`shadcn init\` runs against the \`${template}\` template using one-at-a-time preset diffs.`)
  lines.push("")
  lines.push("## Discovered Parameters")
  lines.push("")

  for (const [key, values] of Object.entries(metadata.visibleParameters)) {
    lines.push(`### ${key}`)
    lines.push("")
    lines.push(`- Values: ${values.map((value) => `\`${String(value)}\``).join(", ")}`)
    if (impactMap[key]) {
      lines.push(`- Tested diff value: \`${String(impactMap[key].testedValue)}\``)
      if (impactMap[key].error) {
        lines.push(`- Generator result: rejected`)
        lines.push(`- Error: ${impactMap[key].error.replaceAll("\n", " ")}`)
      } else {
        lines.push(`- Changed files: ${impactMap[key].changedFiles.map((file) => `\`${file}\``).join(", ") || "none"}`)
        lines.push(`- Changed CSS vars: ${impactMap[key].changedCssVars.map((name) => `\`${name}\``).join(", ") || "none"}`)
        lines.push(`- Changed components.json fields: ${impactMap[key].changedComponentsJsonFields.map((name) => `\`${name}\``).join(", ") || "none"}`)
      }
      lines.push(`- Scope: ${impactMap[key].scope}`)
    } else {
      lines.push("- Tested diff value: not run")
    }
    lines.push("")
  }

  lines.push("## Notes")
  lines.push("")
  lines.push("- `chartColor` is present in the preset codec and init URL even though it is not part of the public preset schema shown in the shipped TypeScript types.")
  lines.push("- `fontHeading` is encoded in preset codes and can affect CSS/theme output independently from body font selection.")
  lines.push("- `components.json` persists `style`, `tailwind.baseColor`, `iconLibrary`, `rtl`, `menuColor`, and `menuAccent` directly.")
  lines.push("- Theme-bearing changes primarily materialize in `app/globals.css` through `:root`, `.dark`, and `@theme inline` variables.")
  lines.push("")

  writeFileSync(path.join(reportsDir, "discovery-report.md"), lines.join("\n"))
}

function writeJson(filePath, value) {
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`)
}

function ensureDir(dir) {
  mkdirSync(dir, { recursive: true })
}

main()
