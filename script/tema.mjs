#!/usr/bin/env node
// Genera el tema «solucode» de la terminal y revisa su contraste.
// Uso: node script/tema.mjs <salida.json>      escribe el tema
//      node script/tema.mjs --contraste        solo imprime la tabla de contraste
//
// La paleta sale de los minerales del cobre: la turquesa de la marca, el cobre, la malaquita,
// la azurita, la cuprita y la pirita. Cada tono se define una vez en OKLCH (claridad, croma, matiz)
// y de ahí salen sus nueve pasos para fondo oscuro y para fondo claro. El 400 es el color vivo;
// del 100 al 300 se acerca al texto y del 500 al 900 se acerca al fondo.
import { writeFileSync } from "node:fs"

const MATIZ_NEUTRO = 215

// claridad, croma y matiz del paso 400 de cada tono, en oscuro y en claro
const tonos = {
  turquesa: { oscuro: [0.77, 0.125, 205], claro: [0.5, 0.1, 212] },
  cobre: { oscuro: [0.77, 0.105, 55], claro: [0.52, 0.12, 50] },
  malaquita: { oscuro: [0.8, 0.14, 158], claro: [0.5, 0.125, 155] },
  pirita: { oscuro: [0.85, 0.115, 92], claro: [0.52, 0.105, 85] },
  azurita: { oscuro: [0.74, 0.12, 250], claro: [0.5, 0.15, 255] },
  cuprita: { oscuro: [0.7, 0.165, 22], claro: [0.55, 0.19, 25] },
}

// pasos de la escala: [claridad, parte del croma del 400]. El 400 se toma del tono.
const escala = {
  oscuro: { 100: [0.95, 0.25], 200: [0.8, 0.45], 300: [0.64, 0.4], 500: [0.53, 0.75], 600: [0.37, 0.52], 700: [0.28, 0.4], 800: [0.22, 0.3], 900: [0.175, 0.2] },
  claro: { 100: [0.24, 0.4], 200: [0.46, 0.4], 300: [0.64, 0.4], 500: [0.83, 0.5], 600: [0.895, 0.34], 700: [0.94, 0.2], 800: [0.97, 0.1], 900: [0.988, 0.04] },
}

// el neutro lleva un matiz frío propio: no es gris, es la roca sobre la que se ven los minerales
const neutro = {
  oscuro: { 100: [0.95, 0.008], 200: [0.8, 0.014], 300: [0.68, 0.02], 400: [0.43, 0.022], 500: [0.335, 0.021], 600: [0.28, 0.02], 700: [0.232, 0.019], 800: [0.2, 0.018], 900: [0.175, 0.017] },
  claro: { 100: [0.23, 0.02], 200: [0.42, 0.02], 300: [0.5, 0.02], 400: [0.76, 0.014], 500: [0.885, 0.012], 600: [0.92, 0.01], 700: [0.948, 0.008], 800: [0.968, 0.006], 900: [0.987, 0.004] },
}

function lineal(L, C, H) {
  const h = (H * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

// OKLCH a hexadecimal sRGB. Si el color no cabe en sRGB, baja el croma hasta que quepa.
export function hex(L, C, H) {
  let croma = C
  let rgb = lineal(L, croma, H)
  while (croma > 0 && rgb.some((x) => x < -0.0005 || x > 1.0005)) {
    croma = Math.max(0, croma - 0.002)
    rgb = lineal(L, croma, H)
  }
  return (
    "#" +
    rgb
      .map((x) => {
        const c = Math.min(1, Math.max(0, x))
        const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
        return Math.round(v * 255).toString(16).padStart(2, "0")
      })
      .join("")
  )
}

function matices(modo) {
  const salida = {}
  salida.roca = Object.fromEntries(Object.entries(neutro[modo]).map(([paso, [L, C]]) => [paso, hex(L, C, MATIZ_NEUTRO)]))
  for (const [nombre, definicion] of Object.entries(tonos)) {
    const [L, C, H] = definicion[modo]
    salida[nombre] = Object.fromEntries(
      [100, 200, 300, 400, 500, 600, 700, 800, 900].map((paso) => {
        if (paso === 400) return [paso, hex(L, C, H)]
        const [claridad, parte] = escala[modo][paso]
        return [paso, hex(claridad, C * parte, H)]
      }),
    )
  }
  return { ...salida, accent: "$hue.turquesa", interactive: "$hue.turquesa", neutral: "$hue.roca" }
}

// fondos de los cambios: el fondo de la pantalla teñido con el mineral, sin llegar a competir con el texto
function cambios(modo) {
  const [verde, rojo] = [tonos.malaquita[modo][2], tonos.cuprita[modo][2]]
  return modo === "oscuro"
    ? {
        added: hex(0.26, 0.04, verde),
        removed: hex(0.25, 0.042, rojo),
        numeroAdded: hex(0.235, 0.035, verde),
        numeroRemoved: hex(0.228, 0.038, rojo),
        realceAdded: hex(0.86, 0.15, verde),
        realceRemoved: hex(0.76, 0.15, rojo),
      }
    : {
        added: hex(0.935, 0.045, verde),
        removed: hex(0.93, 0.04, rojo),
        numeroAdded: hex(0.9, 0.055, verde),
        numeroRemoved: hex(0.895, 0.05, rojo),
        realceAdded: hex(0.6, 0.15, verde),
        realceRemoved: hex(0.6, 0.2, rojo),
      }
}

function modo(nombre) {
  const fondos = cambios(nombre)
  return {
    hue: matices(nombre),
    diff: {
      background: { added: fondos.added, removed: fondos.removed, context: "$hue.neutral.700" },
      highlight: { added: fondos.realceAdded, removed: fondos.realceRemoved },
      lineNumber: {
        text: "$hue.neutral.300",
        background: { added: fondos.numeroAdded, removed: fondos.numeroRemoved },
      },
    },
  }
}

export function tema() {
  const oscuro = modo("oscuro")
  const claro = modo("claro")
  return {
    $schema: "https://opencode.ai/theme.json",
    base: {
      // el primero es el color de «build» y de lo que se puede elegir; el segundo, el de «plan» y de la consola
      categorical: ["turquesa", "cobre", "malaquita", "pirita", "azurita", "cuprita"],
      text: {
        base: "$hue.neutral.100",
        muted: "$hue.neutral.300",
        action: {
          primary: { base: "$text.base", $disabled: "$text.muted", $focused: "$text.base", $selected: "$hue.interactive.400" },
          secondary: { base: "$text.muted", $hovered: "$text.base", $focused: "$hue.interactive.200" },
          destructive: { base: "$hue.neutral.900", $disabled: "$text.muted" },
        },
        formfield: {
          base: "$text.base",
          $hovered: "$hue.interactive.400",
          $focused: "$hue.interactive.400",
          $pressed: "$hue.interactive.400",
          $disabled: "$text.muted",
          $selected: "$hue.interactive.400",
        },
        feedback: {
          error: { base: "$hue.cuprita.400" },
          warning: { base: "$hue.pirita.400" },
          success: { base: "$hue.malaquita.400" },
          info: { base: "$hue.azurita.400" },
        },
      },
      background: {
        base: "$hue.neutral.900",
        raised: { base: "$hue.neutral.700", high: "$hue.neutral.600", max: "$hue.neutral.500" },
        action: {
          primary: { base: "transparent", $hovered: "$hue.neutral.700", $focused: "$hue.interactive.600", $selected: "transparent" },
          secondary: { base: "transparent" },
          destructive: { base: "$hue.cuprita.400" },
        },
        formfield: { base: "$background.base" },
        feedback: {
          error: { base: "$background.base" },
          warning: { base: "$background.base" },
          success: { base: "$background.base" },
          info: { base: "$background.base" },
        },
      },
      border: { base: "$hue.neutral.400" },
      scrollbar: { base: "$hue.neutral.400" },
      diff: {
        text: {
          added: "$hue.malaquita.400",
          removed: "$hue.cuprita.400",
          context: "$hue.neutral.300",
          hunkHeader: "$hue.azurita.300",
        },
        background: oscuro.diff.background,
        highlight: oscuro.diff.highlight,
        lineNumber: oscuro.diff.lineNumber,
      },
      syntax: {
        comment: "$hue.neutral.300",
        keyword: "$hue.cobre.400",
        function: "$hue.turquesa.400",
        variable: "$hue.neutral.100",
        string: "$hue.malaquita.400",
        number: "$hue.pirita.400",
        type: "$hue.azurita.400",
        operator: "$hue.turquesa.200",
        punctuation: "$hue.neutral.200",
      },
      markdown: {
        text: "$hue.neutral.100",
        heading: "$hue.turquesa.400",
        link: "$hue.azurita.400",
        linkText: "$hue.azurita.400",
        code: "$hue.cobre.400",
        blockQuote: "$hue.neutral.200",
        emphasis: "$hue.pirita.400",
        strong: "$hue.neutral.100",
        horizontalRule: "$hue.neutral.400",
        listItem: "$hue.turquesa.300",
        listEnumeration: "$hue.turquesa.300",
        image: "$hue.azurita.400",
        imageText: "$hue.azurita.400",
        codeBlock: "$hue.neutral.100",
      },
      "@dialog": {
        background: {
          base: "$background.raised.base",
          action: {
            primary: { $hovered: "$background.raised.max" },
            secondary: { $hovered: "$background.raised.max" },
          },
        },
        "@footer": { text: { muted: "$hue.neutral.200" } },
      },
    },
    light: {
      hue: claro.hue,
      diff: claro.diff,
      "@dialog": {
        background: {
          base: "$hue.neutral.800",
          raised: { high: "$hue.neutral.700" },
          action: {
            primary: { $hovered: "$hue.neutral.600" },
            secondary: { $hovered: "$hue.neutral.600" },
          },
        },
      },
    },
    dark: { hue: oscuro.hue },
  }
}

// --- contraste (WCAG 2) de los pares que se leen ---
function luminancia(color) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

export function tabla() {
  const filas = []
  for (const nombre of ["oscuro", "claro"]) {
    const m = matices(nombre)
    const f = cambios(nombre)
    const fondo = m.roca[900]
    const elevado = m.roca[700]
    const pares = [
      ["texto sobre fondo", m.roca[100], fondo, 7],
      ["texto tenue sobre fondo", m.roca[300], fondo, 4.5],
      ["texto tenue sobre elevado", m.roca[300], elevado, 4.5],
      ["texto sobre la barra de selección", m.roca[100], m.turquesa[600], 4.5],
      ["línea agregada sobre su fondo", m.roca[100], f.added, 7],
      ["línea quitada sobre su fondo", m.roca[100], f.removed, 7],
      ...Object.keys(tonos).map((t) => [`${t} sobre fondo`, m[t][400], fondo, 4.5]),
      ...Object.keys(tonos).map((t) => [`${t} sobre elevado`, m[t][400], elevado, 4.5]),
    ]
    for (const [par, a, b, minimo] of pares) filas.push({ modo: nombre, par, a, b, razon: contraste(a, b), minimo })
  }
  return filas
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("tema.mjs")) {
  const destino = process.argv[2]
  if (destino && destino !== "--contraste") {
    writeFileSync(destino, JSON.stringify(tema(), null, 2) + "\n")
    console.log(`tema escrito en ${destino}`)
  }
  let fallas = 0
  for (const fila of tabla()) {
    const bien = fila.razon >= fila.minimo
    if (!bien) fallas++
    console.log(
      `${bien ? "  " : "!!"} ${fila.modo.padEnd(6)} ${fila.par.padEnd(36)} ${fila.a} / ${fila.b}  ${fila.razon.toFixed(2)} (mínimo ${fila.minimo})`,
    )
  }
  if (fallas) {
    console.error(`${fallas} pares bajo el mínimo de contraste`)
    process.exit(1)
  }
}
