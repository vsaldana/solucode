// Convierte los cuadros capturados (JSON de spans de opentui) en una página HTML.
// Uso: node render.mjs <salida.html> <título> <carpeta[:etiqueta]>... [--solo=a,b]
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs"
import path from "node:path"

const [salida, titulo, ...resto] = process.argv.slice(2)
const solo = resto.find((x) => x.startsWith("--solo="))?.slice(7).split(",")
const carpetas = resto.filter((x) => !x.startsWith("--")).map((x) => {
  const i = x.lastIndexOf("::")
  return i < 0 ? { dir: x, etiqueta: path.basename(x) } : { dir: x.slice(0, i), etiqueta: x.slice(i + 2) }
})

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const rgb = (c) => {
  if (!c) return null
  const b = c.buffer ?? c
  const v = [b[0], b[1], b[2], b[3]].map(Number)
  const escala = v.every((n) => n <= 1) ? 255 : 1
  if (v[3] * escala < 1) return null
  return `rgb(${Math.round(v[0] * escala)},${Math.round(v[1] * escala)},${Math.round(v[2] * escala)})`
}

function cuadro(archivo) {
  const data = JSON.parse(readFileSync(archivo, "utf8"))
  const fondo = rgb(data.lines[0]?.spans[0]?.bg) ?? "#000"
  const filas = data.lines.map((linea) => {
    const celdas = linea.spans.map((s) => {
      const estilo = []
      const fg = rgb(s.fg)
      const bg = rgb(s.bg)
      if (fg) estilo.push(`color:${fg}`)
      if (bg && bg !== fondo) estilo.push(`background:${bg}`)
      const a = s.attributes ?? 0
      if (a & 1) estilo.push("font-weight:700")
      if (a & 2) estilo.push("opacity:.6")
      if (a & 4) estilo.push("font-style:italic")
      if (a & 8) estilo.push("text-decoration:underline")
      return `<span style="${estilo.join(";")}">${esc(s.text)}</span>`
    })
    return `<div class="fila">${celdas.join("")}</div>`
  })
  return `<div class="term" style="background:${fondo};width:${data.cols}ch">${filas.join("")}</div>`
}

const escenas = [...new Set(carpetas.flatMap((c) => (existsSync(c.dir) ? readdirSync(c.dir) : []).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))))]
  .filter((n) => !solo || solo.includes(n))
  .sort((a, b) => (solo ? solo.indexOf(a) - solo.indexOf(b) : a.localeCompare(b)))

const bloques = escenas.map((nombre) => {
  const columnas = carpetas
    .filter((c) => existsSync(path.join(c.dir, `${nombre}.json`)))
    .map((c) => `<figure><figcaption>${esc(c.etiqueta)} · ${esc(nombre)}</figcaption>${cuadro(path.join(c.dir, `${nombre}.json`))}</figure>`)
  return `<section id="${nombre}">${columnas.join("")}</section>`
})

writeFileSync(
  salida,
  `<!doctype html><html lang="es"><meta charset="utf-8"><title>${esc(titulo)}</title>
<style>
  body{margin:0;padding:24px;background:#1b1e22;color:#cfd6da;font:14px system-ui,sans-serif}
  section{display:flex;flex-wrap:wrap;gap:24px;margin:0 0 32px}
  figure{margin:0}
  figcaption{margin:0 0 8px;font:600 13px system-ui,sans-serif;color:#9aa6ad}
  .term{font-family:"Cascadia Mono","Cascadia Code",Consolas,monospace;font-size:16px;line-height:18px;border-radius:8px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.45)}
  .fila{white-space:pre;height:18px;overflow:hidden}
</style>
<body>${bloques.join("\n")}</body></html>`,
)
console.log(`${salida}: ${escenas.length} escenas`)
