#!/usr/bin/env node
// Prueba de humo del solucode.exe que se va a publicar: lo corre de verdad, en Windows, antes de que nadie lo baje.
//
//   node script/humo.mjs --zip <solucode-windows-x64.zip> --version <2.4.4-solucode.1>
//        [--sha256 <huella>] [--anterior <zip del release anterior>]
//        [--instalador <instalar.ps1 del router> | --configuracion <opencode.jsonc>]
//        [--exe <solucode.exe ya extraído>] [--conserva]
//
//   node script/humo.mjs --repartida --anterior <zip del release anterior> --version <2.4.4-solucode.2>
//        [--sha256 <huella del ZIP publicado>]
//
// Qué revisa, en orden:
//   zip            la huella, y lo mismo que exige el actualizador de quien ya tiene SOLUCODE: tres archivos planos
//                  (solucode.exe, LICENSE, NOTICE) y un ejecutable de Windows.
//   version        --version dice exactamente «solucode v<versión> (Solutoria)», dentro del plazo del actualizador.
//   ayuda          --help responde.
//   servicio       el servicio arranca, dice su versión, pide contraseña y no atiende a un navegador.
//   instalacion    el ejecutable queda en %LOCALAPPDATA%\solucode, como lo deja el instalador, y desde ahí corre lo
//                  que sigue: solo en esa ruta se sabe instalado y hace lo que hace en cada equipo. El servicio de
//                  fondo arranca y conserva un enlace a su imagen.
//   modelos        con la configuración que deja el instalador del router, «models» lista solo los del router.
//   consulta       una consulta completa contra un router falso: llega con el User-Agent y la llave que el router
//                  espera, y la respuesta sale por la terminal.
//   herramienta    el modelo falso pide correr un comando y recibe su salida: la herramienta de comandos funciona.
//   actualizacion  (con --anterior) lo que le pasa a quien se actualiza con otra terminal abierta: el ejecutable
//                  instalado se cambia con el servicio anterior abierto, como lo cambia el actualizador; la terminal
//                  nueva habla con ese servicio; después el servicio nuevo abre la base que dejó el anterior.
//
// Con --repartida es otra corrida, de un solo paso, para después de promover la versión en el router:
//   repartida      quien tiene el release anterior la recibe: el ejecutable anterior, instalado en una carpeta propia,
//                  lee el manifiesto de producción, baja el ZIP, valida su huella y se reemplaza con «upgrade».
//
// Nada sale a internet: el router es falso y la llave, inventada. La excepción es --repartida, que lee el manifiesto
// público del router y baja el release, sin llave. Cada instalación de prueba vive en una carpeta temporal propia
// (perfil, AppData, ProgramData, base de datos), sin tocar el SOLUCODE instalado en el equipo.
// No trae dependencias: corre con el Node del runner.

import { spawn, spawnSync } from "node:child_process"
import { createHash, randomBytes } from "node:crypto"
import fs from "node:fs"
import http from "node:http"
import https from "node:https"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { crc32, inflateRawSync } from "node:zlib"

const args = (() => {
  const out = {}
  const lista = process.argv.slice(2)
  for (let i = 0; i < lista.length; i++) {
    const nombre = lista[i]
    if (!nombre.startsWith("--")) fallar(`argumento no esperado: ${nombre}`)
    if (nombre === "--conserva") out.conserva = true
    else if (nombre === "--repartida") out.repartida = true
    else out[nombre.slice(2)] = lista[++i]
  }
  return out
})()

function fallar(mensaje) {
  console.error(mensaje)
  console.error(
    "uso: node script/humo.mjs --zip <zip> --version <versión> [--sha256 <huella>] [--anterior <zip>] [--instalador <instalar.ps1> | --configuracion <archivo>] [--exe <exe>] [--conserva]",
  )
  console.error("     node script/humo.mjs --repartida --anterior <zip> --version <versión> [--sha256 <huella>]")
  process.exit(2)
}

if (!args.version || !/^\d+\.\d+\.\d+-solucode\.\d+$/.test(args.version))
  fallar("falta --version, con la forma 2.4.4-solucode.1")
if (args.repartida) {
  if (!args.anterior) fallar("--repartida necesita --anterior: el ZIP del release desde el que se actualiza")
} else if (!args.zip && !args.exe) fallar("falta --zip (o --exe)")

const aqui = path.dirname(fileURLToPath(import.meta.url))
const windows = process.platform === "win32"
// La carpeta temporal, con su nombre largo: en un runner de GitHub %TEMP% viene en la forma corta de Windows
// (C:\Users\RUNNER~1\…), y el actualizador compara %LOCALAPPDATA% con la ruta larga del ejecutable que corre.
const raiz = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "solucode-humo-"))
const llave = `humo-${randomBytes(12).toString("hex")}`
// El mismo molde con que el router lee la versión y el cliente (apps/router/version_minima.go de conversusgo).
const agenteRouter =
  /^opencode\/[A-Za-z0-9._-]{1,40}\/([0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}(?:-solucode\.[0-9]{1,6})?)\/([A-Za-z0-9._-]{1,40})$/
// El plazo que el actualizador le da a «--version» del ejecutable que acaba de bajar.
const plazoVersion = 30_000
// El manifiesto que consulta toda terminal instalada (manifestURL en packages/cli/src/services/solucode-updater.ts).
const manifiestoRouter = "https://router.conversus.digital/solucode/actualizacion.json"
const resultados = []
const notas = []

// ---------- utilidades ----------

function huella(bytes) {
  return createHash("sha256").update(bytes).digest("hex")
}

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje)
}

function recorte(texto, largo = 1500) {
  const limpio = String(texto ?? "").replaceAll(llave, "<llave>")
  return limpio.length > largo ? `…${limpio.slice(-largo)}` : limpio
}

/** Lee el ZIP con las reglas de packages/cli/src/services/solucode-archive.ts: lo que no pase aquí, no se instala. */
function leerZip(archivo) {
  const zip = fs.readFileSync(archivo)
  const fin = zip.length - 22
  exigir(fin >= 0 && zip.readUInt32LE(fin) === 0x06054b50, "ZIP inválido o con comentario al final")
  exigir(
    zip.readUInt32LE(fin + 4) === 0 && zip.readUInt16LE(fin + 8) === 3 && zip.readUInt16LE(fin + 10) === 3,
    `el ZIP debe traer exactamente tres archivos y trae ${zip.readUInt16LE(fin + 10)}`,
  )
  const inicio = zip.readUInt32LE(fin + 16)
  exigir(inicio + zip.readUInt32LE(fin + 12) === fin, "directorio del ZIP inválido")
  const faltan = new Set(["solucode.exe", "LICENSE", "NOTICE"])
  const archivos = {}
  let entrada = inicio
  for (let i = 0; i < 3; i++) {
    exigir(zip.readUInt32LE(entrada) === 0x02014b50, "entrada del ZIP inválida")
    const banderas = zip.readUInt16LE(entrada + 8)
    const metodo = zip.readUInt16LE(entrada + 10)
    const comprimido = zip.readUInt32LE(entrada + 20)
    const largo = zip.readUInt32LE(entrada + 24)
    const largoNombre = zip.readUInt16LE(entrada + 28)
    const nombre = zip.subarray(entrada + 46, entrada + 46 + largoNombre).toString("utf8")
    const local = zip.readUInt32LE(entrada + 42)
    exigir(faltan.delete(nombre), `el ZIP trae «${nombre}», que el actualizador no acepta`)
    exigir(!(banderas & 1) && (metodo === 0 || metodo === 8), `«${nombre}» viene cifrado o con otra compresión`)
    exigir(largo <= 512 * 1024 * 1024, `«${nombre}» pasa de 512 MB, el tope del actualizador`)
    exigir(zip.readUInt32LE(local) === 0x04034b50 && zip.readUInt16LE(local + 8) === metodo, "cabecera del ZIP inválida")
    const desde = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    exigir(desde + comprimido <= inicio, `«${nombre}» está truncado`)
    const crudo = zip.subarray(desde, desde + comprimido)
    const contenido = metodo === 0 ? crudo : inflateRawSync(crudo, { maxOutputLength: Math.max(1, largo) })
    exigir(contenido.length === largo && crc32(contenido) === zip.readUInt32LE(entrada + 16), `«${nombre}» está corrupto`)
    archivos[nombre] = contenido
    entrada += 46 + largoNombre + zip.readUInt16LE(entrada + 30) + zip.readUInt16LE(entrada + 32)
  }
  exigir(entrada === fin, "sobran datos en el directorio del ZIP")
  exigir(archivos["solucode.exe"][0] === 0x4d && archivos["solucode.exe"][1] === 0x5a, "solucode.exe no es un ejecutable de Windows")
  return { huella: huella(zip), bytes: zip.length, archivos }
}

function extraer(archivo, carpeta) {
  const zip = leerZip(archivo)
  fs.mkdirSync(carpeta, { recursive: true })
  for (const [nombre, contenido] of Object.entries(zip.archivos)) fs.writeFileSync(path.join(carpeta, nombre), contenido)
  if (!windows) fs.chmodSync(path.join(carpeta, "solucode.exe"), 0o755)
  return { ...zip, exe: path.join(carpeta, "solucode.exe") }
}

/**
 * El entorno de una instalación de prueba: perfil, AppData, ProgramData y carpetas XDG propias, y las tres
 * variables que deja el instalador. Del entorno de quien corre la prueba pasan solo las variables del sistema, por
 * nombre: OpenCode toma por proveedor configurado cualquier llave que encuentre (OPENROUTER_API_KEY, por ejemplo), y
 * una prueba no puede salir a un proveedor de verdad con la llave de nadie.
 */
const delSistema = new Set(
  [
    "SystemRoot", "windir", "SystemDrive", "ComSpec", "Path", "PATHEXT", "OS", "NUMBER_OF_PROCESSORS",
    "PROCESSOR_ARCHITECTURE", "PROCESSOR_IDENTIFIER", "PROCESSOR_LEVEL", "PROCESSOR_REVISION", "ProgramFiles",
    "ProgramFiles(x86)", "ProgramW6432", "CommonProgramFiles", "CommonProgramFiles(x86)", "CommonProgramW6432",
    "PSModulePath", "PUBLIC", "COMPUTERNAME", "USERNAME", "USERDOMAIN", "DriverData", "LANG", "LC_ALL", "TZ",
  ].map((nombre) => nombre.toLowerCase()),
)

function entorno(casa, extra = {}) {
  const env = {}
  for (const [nombre, valor] of Object.entries(process.env)) {
    if (delSistema.has(nombre.toLowerCase())) env[nombre] = valor
  }
  const poner = (nombre, valor) => {
    for (const otro of Object.keys(env)) if (otro.toLowerCase() === nombre.toLowerCase()) delete env[otro]
    if (valor !== undefined) env[nombre] = valor
  }
  const carpeta = (nombre) => {
    const ruta = path.join(casa, nombre)
    fs.mkdirSync(ruta, { recursive: true })
    return ruta
  }
  poner("HOME", casa)
  poner("USERPROFILE", casa)
  poner("LOCALAPPDATA", carpeta("local"))
  poner("APPDATA", carpeta("roaming"))
  poner("ProgramData", carpeta("program-data"))
  poner("TEMP", carpeta("tmp"))
  poner("TMP", carpeta("tmp"))
  poner("XDG_CACHE_HOME", carpeta("cache"))
  poner("XDG_CONFIG_HOME", carpeta("xdg-config"))
  poner("XDG_DATA_HOME", carpeta("data"))
  poner("XDG_STATE_HOME", carpeta("state"))
  poner("NO_COLOR", "1")
  poner("CI", undefined)
  // Lo que deja instalar.ps1 en el usuario de Windows (variablesOpenCode en apps/router/configuracion.go).
  poner("OPENCODE_DISABLE_MODELS_FETCH", "1")
  poner("OPENCODE_DISABLE_FREE_MODELS", "1")
  poner("OPENCODE_DISABLE_PROJECT_CONFIG", "1")
  poner("ROUTER_LLAVE", llave)
  // Un ejecutable de prueba no se actualiza solo: lo que se prueba es este.
  poner("OPENCODE_DISABLE_AUTOUPDATE", "1")
  for (const [nombre, valor] of Object.entries(extra)) poner(nombre, valor)
  return env
}

/** Corre un comando hasta que termina. Nunca lanza por el código de salida: quien llama decide. */
function correr(exe, argumentos, { env, cwd, plazo = 240_000, entrada } = {}) {
  return new Promise((resolve) => {
    const inicio = Date.now()
    const hijo = spawn(exe, argumentos, { env, cwd, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] })
    let stdout = ""
    let stderr = ""
    let vencido = false
    hijo.stdout.on("data", (d) => (stdout += d))
    hijo.stderr.on("data", (d) => (stderr += d))
    const reloj = setTimeout(() => {
      vencido = true
      matar(hijo.pid)
    }, plazo)
    hijo.on("error", (error) => {
      clearTimeout(reloj)
      resolve({ codigo: -1, stdout, stderr: `${stderr}\n${error.message}`, ms: Date.now() - inicio, vencido })
    })
    hijo.on("close", (codigo) => {
      clearTimeout(reloj)
      resolve({ codigo, stdout, stderr, ms: Date.now() - inicio, vencido })
    })
    hijo.stdin.end(entrada ?? "")
  })
}

function matar(pid) {
  if (!pid) return
  if (windows) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" })
  else
    try {
      process.kill(pid, "SIGKILL")
    } catch {}
}

/** Baja todo proceso cuyo ejecutable vive en la carpeta de la prueba: el servicio queda de fondo a propósito. */
function barrer() {
  if (!windows) return
  const guion = `$raiz = $env:HUMO_RAIZ; Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`
  spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", guion], {
    windowsHide: true,
    stdio: "ignore",
    env: { ...process.env, HUMO_RAIZ: raiz },
    timeout: 60_000,
  })
}

function bien(resultado, que) {
  exigir(!resultado.vencido, `${que}: no terminó en el plazo\n${recorte(resultado.stderr || resultado.stdout)}`)
  exigir(
    resultado.codigo === 0,
    `${que}: salió con ${resultado.codigo}\n--- stderr\n${recorte(resultado.stderr)}\n--- stdout\n${recorte(resultado.stdout)}`,
  )
  return resultado
}

/**
 * Una petición HTTP sin nada de más. No es fetch a propósito: el de Node agrega sec-fetch-mode, y el servicio de
 * SOLUCODE toma por navegador a quien lo trae.
 */
function pedir(url, cabeceras = {}) {
  return new Promise((resolve, reject) => {
    const peticion = (url.startsWith("https:") ? https : http).get(url, { headers: cabeceras, timeout: 30_000 }, (respuesta) => {
      const partes = []
      respuesta.on("data", (d) => partes.push(d))
      respuesta.on("end", () => resolve({ status: respuesta.statusCode, texto: Buffer.concat(partes).toString("utf8") }))
    })
    peticion.on("timeout", () => peticion.destroy(new Error(`${url} no respondió en 30 s`)))
    peticion.on("error", reject)
  })
}

function puertoLibre() {
  return new Promise((resolve, reject) => {
    const servidor = http.createServer()
    servidor.on("error", reject)
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = servidor.address()
      servidor.close(() => resolve(port))
    })
  })
}

async function paso(nombre, funcion) {
  const inicio = Date.now()
  process.stdout.write(`\n=== ${nombre}\n`)
  try {
    const detalle = (await funcion()) ?? ""
    const ms = Date.now() - inicio
    resultados.push({ nombre, bien: true, ms, detalle })
    console.log(`bien (${(ms / 1000).toFixed(1)} s)${detalle ? `: ${detalle}` : ""}`)
    return true
  } catch (error) {
    const ms = Date.now() - inicio
    const detalle = recorte(error?.message ?? error, 4000)
    resultados.push({ nombre, bien: false, ms, detalle })
    console.log(`FALLA (${(ms / 1000).toFixed(1)} s):\n${detalle}`)
    return false
  }
}

// ---------- el router falso ----------

/**
 * Habla el protocolo de mensajes de Anthropic, que es el que usa el proveedor «router» de la configuración. Lo que
 * responde lo decide el texto de la consulta:
 *   HUMO-TEXTO        responde un texto fijo.
 *   HUMO-HERRAMIENTA  pide correr un comando con la herramienta de comandos y, al recibir su salida, responde.
 * Guarda cada petición para que la prueba revise con qué llegó.
 */
function routerFalso() {
  const peticiones = []
  const marca = `humo-${randomBytes(4).toString("hex")}`
  const textoDe = (contenido) =>
    typeof contenido === "string"
      ? contenido
      : Array.isArray(contenido)
        ? contenido.map((parte) => (parte?.type === "text" ? parte.text : parte?.type === "tool_result" ? textoDe(parte.content) : "")).join("\n")
        : ""
  const eventos = (res, lista) => {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" })
    for (const evento of lista) res.write(`event: ${evento.type}\ndata: ${JSON.stringify(evento)}\n\n`)
    res.end()
  }
  const mensaje = (modelo, bloque, razon) => {
    const inicioBloque =
      bloque.type === "text"
        ? { type: "text", text: "" }
        : { type: "tool_use", id: bloque.id, name: bloque.name, input: {} }
    const delta =
      bloque.type === "text"
        ? { type: "text_delta", text: bloque.text }
        : { type: "input_json_delta", partial_json: JSON.stringify(bloque.input) }
    return [
      {
        type: "message_start",
        message: {
          id: `msg_${randomBytes(6).toString("hex")}`,
          type: "message",
          role: "assistant",
          model: modelo,
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 12, output_tokens: 1 },
        },
      },
      { type: "content_block_start", index: 0, content_block: inicioBloque },
      { type: "content_block_delta", index: 0, delta },
      { type: "content_block_stop", index: 0 },
      { type: "message_delta", delta: { stop_reason: razon, stop_sequence: null }, usage: { output_tokens: 9 } },
      { type: "message_stop" },
    ]
  }
  const responder = (cuerpo) => {
    const mensajes = Array.isArray(cuerpo.messages) ? cuerpo.messages : []
    const usuario = mensajes.filter((m) => m.role === "user")
    const todo = usuario.map((m) => textoDe(m.content)).join("\n")
    const resultados = usuario.flatMap((m) => (Array.isArray(m.content) ? m.content.filter((p) => p?.type === "tool_result") : []))
    const herramientas = Array.isArray(cuerpo.tools) ? cuerpo.tools : []
    if (todo.includes("HUMO-HERRAMIENTA") && herramientas.length > 0) {
      if (resultados.length > 0) return { type: "text", text: `Listo: ${marca}-fin` }
      const comando =
        herramientas.find((h) => /^(bash|shell)$/i.test(h.name) && h.input_schema?.properties?.command) ??
        herramientas.find((h) => h.input_schema?.properties?.command)
      if (!comando) return { type: "text", text: `SIN-HERRAMIENTA-DE-COMANDOS: ${herramientas.map((h) => h.name).join(", ")}` }
      const input = {}
      for (const requerido of comando.input_schema.required ?? []) {
        const tipo = comando.input_schema.properties?.[requerido]?.type
        input[requerido] = tipo === "number" || tipo === "integer" ? 30_000 : tipo === "boolean" ? false : "prueba de humo"
      }
      input.command = `echo ${marca}-comando`
      return { type: "tool_use", id: `toolu_${randomBytes(6).toString("hex")}`, name: comando.name, input }
    }
    if (todo.includes("HUMO-TEXTO")) return { type: "text", text: `Respuesta de humo: ${marca}-texto` }
    return { type: "text", text: "Humo" }
  }
  const servidor = http.createServer((req, res) => {
    const partes = []
    req.on("data", (d) => partes.push(d))
    req.on("end", () => {
      const crudo = Buffer.concat(partes).toString("utf8")
      let cuerpo
      try {
        cuerpo = crudo ? JSON.parse(crudo) : undefined
      } catch {}
      const ruta = (req.url ?? "").split("?")[0]
      peticiones.push({ metodo: req.method, ruta, cabeceras: req.headers, cuerpo })
      if (req.method === "POST" && ruta === "/api/v1/messages" && cuerpo) {
        const bloque = responder(cuerpo)
        const razon = bloque.type === "tool_use" ? "tool_use" : "end_turn"
        if (cuerpo.stream) return eventos(res, mensaje(cuerpo.model, bloque, razon))
        res.writeHead(200, { "content-type": "application/json" })
        return res.end(
          JSON.stringify({
            id: `msg_${randomBytes(6).toString("hex")}`,
            type: "message",
            role: "assistant",
            model: cuerpo.model,
            content: [bloque],
            stop_reason: razon,
            stop_sequence: null,
            usage: { input_tokens: 12, output_tokens: 9 },
          }),
        )
      }
      res.writeHead(404, { "content-type": "application/json" })
      res.end(JSON.stringify({ type: "error", error: { type: "not_found_error", message: "el router falso no tiene esa ruta" } }))
    })
  })
  return new Promise((resolve) => {
    servidor.listen(0, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${servidor.address().port}`,
        marca,
        peticiones,
        consultas: () => peticiones.filter((p) => p.metodo === "POST" && p.ruta === "/api/v1/messages"),
        cerrar: () => new Promise((listo) => servidor.close(() => listo())),
      })
      servidor.unref()
    })
  })
}

/**
 * La configuración que el instalador del router deja en %ProgramData%\opencode\opencode.jsonc. Con --instalador sale
 * del instalar.ps1 que entrega producción (el bloque «$texto = @' … '@», el mismo corte que revisa
 * apps/router/instalador_test.go en conversusgo); sin él, de la copia de script/humo/opencode.jsonc.
 */
let configuracionLeida
function configuracion() {
  if (configuracionLeida) return configuracionLeida
  const copia = path.join(aqui, "humo", "opencode.jsonc")
  if (args.configuracion) return (configuracionLeida = { origen: args.configuracion, texto: fs.readFileSync(args.configuracion, "utf8") })
  if (!args.instalador) return (configuracionLeida = { origen: copia, texto: fs.readFileSync(copia, "utf8") })
  const guion = fs.readFileSync(args.instalador, "utf8").replace(/\r\n/g, "\n")
  const abre = "$texto = @'\n"
  const inicio = guion.indexOf(abre)
  const fin = guion.indexOf("\n'@\n", inicio)
  exigir(inicio >= 0 && fin > inicio, `${args.instalador} no trae el bloque de configuración ($texto = @' … '@)`)
  const texto = `${guion.slice(inicio + abre.length, fin)}\n`
  if (texto !== fs.readFileSync(copia, "utf8").replace(/\r\n/g, "\n")) {
    const aviso = "La configuración que entrega el instalador en producción ya no es la de script/humo/opencode.jsonc: actualiza la copia."
    notas.push(`**${aviso}**`)
    if (process.env.GITHUB_ACTIONS) console.log(`::warning::${aviso}`)
  }
  notas.push("configuración: la que entrega hoy el instalador del router")
  return (configuracionLeida = { origen: args.instalador, texto })
}

/** La configuración del instalador, apuntada al router falso y dejada donde la deja el instalador. */
function instalarConfiguracion(casa, router) {
  const { origen, texto } = configuracion()
  const veces = texto.split("https://router.conversus.digital").length - 1
  exigir(veces === 1, `la configuración (${origen}) nombra al router ${veces} veces y la prueba espera una: su baseURL`)
  const carpeta = path.join(casa, "program-data", "opencode")
  fs.mkdirSync(carpeta, { recursive: true })
  fs.writeFileSync(path.join(carpeta, "opencode.jsonc"), texto.replace("https://router.conversus.digital", router.url))
}

/**
 * Una instalación de prueba como la deja el instalador del router: el ejecutable en %LOCALAPPDATA%\solucode y la
 * configuración en %ProgramData%. Solo desde esa ruta el ejecutable se sabe instalado (SolucodeUpdater.installed), y
 * entonces hace lo que hace en cada equipo: toma un candado antes de conectarse al servicio, y el servicio conserva
 * otro enlace a su imagen para que el ejecutable se pueda reemplazar. El servicio de fondo de SOLUCODE usa un puerto
 * fijo del equipo: aquí va en uno libre, para no chocar con otra instalación de prueba ni con el SOLUCODE de quien
 * corre esto en su PC.
 */
async function instalacion(nombre, router, origen) {
  const casa = path.join(raiz, nombre)
  const env = entorno(casa)
  instalarConfiguracion(casa, router)
  const carpeta = path.join(env.LOCALAPPDATA, "solucode")
  fs.mkdirSync(carpeta, { recursive: true })
  const exe = path.join(carpeta, "solucode.exe")
  fs.copyFileSync(origen, exe)
  if (!windows) fs.chmodSync(exe, 0o755)
  const proyecto = path.join(casa, "proyecto")
  fs.mkdirSync(proyecto, { recursive: true })
  fs.writeFileSync(path.join(proyecto, "LEEME.txt"), "Proyecto de la prueba de humo de SOLUCODE.\n")
  const puerto = await puertoLibre()
  bien(await correr(exe, ["service", "set", "port", String(puerto)], { env, cwd: proyecto }), "service set port")
  return { casa, env, proyecto, puerto, exe, carpeta }
}

/**
 * El enlace a su propia imagen que el servicio instalado deja junto al ejecutable mientras corre (RetainedImage, en
 * packages/cli/src/server-process.ts). Que esté dice dos cosas: que el ejecutable se reconoció instalado, y que
 * reemplazarlo con el servicio abierto no deja a Windows sin poder borrar la imagen anterior.
 */
function exigirImagenConservada(sitio, pid) {
  if (!windows) return
  const nombres = fs.readdirSync(sitio.carpeta)
  exigir(
    nombres.some((nombre) => new RegExp(`^opencode-service-${pid}-[0-9a-f]+\\.exe$`).test(nombre)),
    `el servicio de fondo (pid ${pid}) no dejó el enlace a su imagen en ${sitio.carpeta} (hay: ${nombres.join(", ")}): el ejecutable no se reconoció instalado, o cambió la forma en que el servicio deja reemplazable su imagen`,
  )
}

/**
 * Cambia el ejecutable instalado como lo hace el actualizador (replace, en solucode-updater.ts), con lo que esté
 * corriendo: primero encima y, si Windows no deja porque la imagen está en uso, moviendo antes la anterior.
 */
function reemplazar(origen, ejecutable) {
  const carpeta = path.dirname(ejecutable)
  const candidato = path.join(carpeta, `.solucode-update-${randomBytes(4).toString("hex")}.exe`)
  fs.copyFileSync(origen, candidato)
  if (!windows) fs.chmodSync(candidato, 0o755)
  const respaldo = path.join(carpeta, `opencode-upgrade-${process.pid}-${randomBytes(4).toString("hex")}.exe`)
  fs.linkSync(ejecutable, respaldo)
  let como = "encima del anterior"
  try {
    fs.renameSync(candidato, ejecutable)
  } catch {
    como = "moviendo antes el anterior"
    fs.rmSync(respaldo)
    fs.renameSync(ejecutable, respaldo)
    try {
      fs.renameSync(candidato, ejecutable)
    } catch (error) {
      fs.renameSync(respaldo, ejecutable)
      throw new Error(
        `con el servicio anterior abierto, Windows no permitió cambiar el ejecutable (${error.message}): la actualización automática no se podría instalar`,
      )
    }
  }
  try {
    fs.rmSync(respaldo, { force: true })
  } catch {}
  return como
}

/** Revisa con qué llegó una consulta al router: es el contrato de version_minima.go y de la configuración. */
function revisarConsulta(peticion, version) {
  const agente = String(peticion.cabeceras["user-agent"] ?? "")
  const calce = agenteRouter.exec(agente)
  exigir(calce, `el User-Agent «${agente}» no tiene la forma opencode/<canal>/<versión>/<cliente> que lee el router`)
  exigir(calce[1] === version, `el User-Agent declara la versión ${calce[1]} y el ejecutable es la ${version}`)
  exigir(calce[2] === "cli", `el User-Agent declara el cliente «${calce[2]}» y el router solo deja pasar «cli»`)
  exigir(
    peticion.cabeceras.authorization === `Bearer ${llave}`,
    "la consulta no llegó con «Authorization: Bearer <ROUTER_LLAVE>», que es como el router reconoce a la persona",
  )
  return agente
}

async function consultar(exe, sitio, router, texto, extra = []) {
  const antes = router.consultas().length
  const salida = bien(
    await correr(exe, ["run", ...extra, texto], { env: sitio.env, cwd: sitio.proyecto }),
    `run «${texto}»`,
  )
  const nuevas = router.consultas().slice(antes)
  exigir(nuevas.length > 0, `run terminó sin consultar al router\n${recorte(salida.stderr || salida.stdout)}`)
  return { salida, nuevas }
}

async function info(exe, sitio) {
  const salida = bien(await correr(exe, ["api", "GET", "/api/info"], { env: sitio.env, cwd: sitio.proyecto }), "api GET /api/info")
  try {
    return JSON.parse(salida.stdout)
  } catch {
    throw new Error(`api GET /api/info no devolvió JSON:\n${recorte(salida.stdout)}`)
  }
}

/** Los identificadores de las sesiones del proyecto de prueba, ordenados. */
async function sesiones(exe, sitio) {
  const salida = bien(
    await correr(exe, ["session", "list", "--format", "json"], { env: sitio.env, cwd: sitio.proyecto }),
    "session list",
  )
  if (salida.stdout.trim() === "") return []
  try {
    return JSON.parse(salida.stdout).map((sesion) => sesion.id).sort()
  } catch {
    throw new Error(`session list no devolvió JSON:\n${recorte(salida.stdout)}`)
  }
}

async function detenerServicio(exe, sitio) {
  await correr(exe, ["service", "stop"], { env: sitio.env, cwd: sitio.proyecto, plazo: 120_000 })
}

// ---------- los pasos ----------

/**
 * Después de promover la versión en el router: ¿la recibe quien tiene la anterior? Es lo único que recorre el camino
 * de verdad, con el manifiesto y la descarga de producción. Si la huella de apps/router/actualizacion.go quedó mal
 * copiada, ninguna terminal puede actualizarse: aquí se ve en un minuto.
 */
async function repartida() {
  const version = args.version
  await paso("repartida", async () => {
    exigir(windows, "el actualizador de SOLUCODE solo existe en Windows")
    const publicado = await pedir(manifiestoRouter, { "User-Agent": "solucode-humo" })
    exigir(publicado.status === 200, `${manifiestoRouter} respondió ${publicado.status}\n${recorte(publicado.texto, 300)}`)
    const manifiesto = JSON.parse(publicado.texto)
    exigir(
      manifiesto.version === version,
      `el router reparte la ${manifiesto.version} y se esperaba la ${version}: ¿ya se desplegó el cambio de apps/router/actualizacion.go?`,
    )
    if (args.sha256)
      exigir(
        manifiesto.sha256 === args.sha256.toLowerCase(),
        `el router publica la huella ${manifiesto.sha256} y el ZIP del release tiene ${args.sha256}: nadie podría actualizarse`,
      )
    const casa = path.join(raiz, "repartida")
    // Sin llave y sin la variable que apaga la actualización: lo que tiene cualquier equipo con SOLUCODE instalado.
    const env = entorno(casa, { ROUTER_LLAVE: undefined, OPENCODE_DISABLE_AUTOUPDATE: undefined })
    // El actualizador solo se activa en %LOCALAPPDATA%\solucode\solucode.exe: ahí queda el release anterior.
    const exe = extraer(path.resolve(args.anterior), path.join(env.LOCALAPPDATA, "solucode")).exe
    const dice = async (que) => bien(await correr(exe, ["--version"], { env, cwd: casa, plazo: 120_000 }), que).stdout.trim()
    const antes = /^solucode v(\d+\.\d+\.\d+(?:-solucode\.\d+)?)\s/.exec(await dice("--version del anterior"))?.[1]
    exigir(antes, "el ejecutable anterior no dice su versión")
    exigir(antes !== version, `el anterior ya es la ${version}: no hay actualización que probar`)
    const sube = await correr(exe, ["upgrade"], { env, cwd: casa, plazo: 10 * 60_000 })
    bien(sube, "upgrade")
    const ahora = await dice("--version después de actualizar")
    exigir(
      ahora === `solucode v${version} (Solutoria)`,
      `después de «upgrade» el ejecutable dice «${ahora}» y se esperaba la ${version}\n--- upgrade\n${recorte(sube.stdout)}`,
    )
    const otra = bien(await correr(exe, ["upgrade"], { env, cwd: casa, plazo: 180_000 }), "upgrade, segunda vez")
    exigir(otra.stdout.includes("ya está al día"), `con la versión nueva, «upgrade» no dice que está al día:\n${recorte(otra.stdout)}`)
    notas.push(`manifiesto del router: versión ${manifiesto.version}, sha256 ${manifiesto.sha256}`)
    notas.push(`de ${antes} a ${version}: «upgrade» tardó ${(sube.ms / 1000).toFixed(1)} s en bajar, validar y reemplazar`)
    return `la ${antes} se actualizó sola a la ${version} con el manifiesto y la descarga de producción`
  })
}

async function principal() {
  if (args.repartida) return repartida()
  const version = args.version
  let exe = args.exe ? path.resolve(args.exe) : undefined

  if (args.zip) {
    const listo = await paso("zip", async () => {
      const zip = extraer(path.resolve(args.zip), path.join(raiz, "nuevo"))
      if (args.sha256) exigir(zip.huella === args.sha256.toLowerCase(), `la huella del ZIP es ${zip.huella} y se esperaba ${args.sha256}`)
      exe = zip.exe
      notas.push(`ZIP: ${(zip.bytes / 1024 / 1024).toFixed(1)} MB, sha256 ${zip.huella}`)
      return `tres archivos, solucode.exe de ${(zip.archivos["solucode.exe"].length / 1024 / 1024).toFixed(1)} MB, sha256 ${zip.huella}`
    })
    if (!listo) return
  }

  const frio = { env: entorno(path.join(raiz, "frio")), cwd: raiz }
  const arranca = await paso("version", async () => {
    const primera = await correr(exe, ["--version"], { ...frio, plazo: 120_000 })
    bien(primera, "--version")
    const dice = primera.stdout.trim()
    exigir(dice === `solucode v${version} (Solutoria)`, `--version dice «${dice}» y se esperaba «solucode v${version} (Solutoria)»`)
    exigir(/^solucode v(\d+\.\d+\.\d+(?:-solucode\.\d+)?)\s/.exec(dice)?.[1] === version, "el actualizador no leería esa versión")
    const segunda = bien(await correr(exe, ["--version"], frio), "--version, segunda vez")
    notas.push(`--version: ${primera.ms} ms la primera vez y ${segunda.ms} ms la segunda (el actualizador espera ${plazoVersion / 1000} s)`)
    exigir(primera.ms < plazoVersion, `el primer --version tardó ${primera.ms} ms: el actualizador lo corta a los ${plazoVersion / 1000} s y no instalaría esta versión`)
    return `«${dice}», ${primera.ms} ms en frío`
  })
  if (!arranca) return

  await paso("ayuda", async () => {
    const ayuda = bien(await correr(exe, ["--help"], frio), "--help")
    exigir(/solucode/i.test(ayuda.stdout), `--help no nombra a solucode:\n${recorte(ayuda.stdout)}`)
  })

  await paso("servicio", async () => {
    const casa = path.join(raiz, "servicio")
    const clave = `humo-${randomBytes(8).toString("hex")}`
    const hijo = spawn(exe, ["serve", "--stdio", "--port", "0", "--hostname", "127.0.0.1"], {
      cwd: casa,
      env: entorno(casa, { OPENCODE_PASSWORD: clave }),
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    })
    let stdout = ""
    let stderr = ""
    hijo.stdout.on("data", (d) => (stdout += d))
    hijo.stderr.on("data", (d) => (stderr += d))
    try {
      const inicio = Date.now()
      let url
      while (!url) {
        exigir(hijo.exitCode === null, `el servicio terminó solo con ${hijo.exitCode}\n${recorte(stderr || stdout)}`)
        exigir(Date.now() - inicio < 180_000, `el servicio no anunció su dirección en 3 minutos\n${recorte(stderr || stdout)}`)
        const linea = stdout.split(/\r?\n/).find((l) => l.startsWith('{"url":'))
        if (linea) url = JSON.parse(linea).url
        else await new Promise((listo) => setTimeout(listo, 100))
      }
      const arranque = Date.now() - inicio
      const basica = { Authorization: `Basic ${Buffer.from(`opencode:${clave}`).toString("base64")}` }
      const conClave = await pedir(`${url}/api/info`, basica)
      exigir(conClave.status === 200, `/api/info respondió ${conClave.status} con la contraseña\n${recorte(conClave.texto)}`)
      const datos = JSON.parse(conClave.texto)
      exigir(datos.version === version, `el servicio dice la versión ${datos.version} y se esperaba ${version}`)
      const sinClave = await pedir(`${url}/api/info`)
      exigir(sinClave.status === 401, `/api/info respondió ${sinClave.status} sin contraseña y se esperaba 401`)
      // SOLUCODE se usa solo desde la terminal: lo que venga de un navegador no pasa, ni con la contraseña.
      const navegador = await pedir(`${url}/api/info`, {
        ...basica,
        Origin: "http://127.0.0.1:3000",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
        "Sec-Fetch-Mode": "cors",
      })
      exigir(navegador.status === 403, `una petición de navegador recibió ${navegador.status} y se esperaba 403`)
      const pagina = await pedir(`${url}/`, basica)
      exigir(
        pagina.status === 403 && pagina.texto.includes("La versión web no está disponible en SOLUCODE"),
        `la raíz del servicio respondió ${pagina.status} y se esperaba el 403 que dice que no hay versión web\n${recorte(pagina.texto, 300)}`,
      )
      notas.push(`servicio: anunció su dirección a los ${arranque} ms`)
      return `versión ${datos.version}, 401 sin contraseña, 403 a un navegador, sin interfaz web`
    } finally {
      hijo.stdin.end()
      matar(hijo.pid)
    }
  })

  const router = await routerFalso()
  let limpia
  try {
    const instalada = await paso("instalacion", async () => {
      limpia = await instalacion("limpia", router, exe)
      bien(await correr(limpia.exe, ["service", "start"], { env: limpia.env, cwd: limpia.proyecto }), "service start")
      const datos = await info(limpia.exe, limpia)
      exigir(datos.version === version, `el servicio de fondo dice la versión ${datos.version} y se esperaba ${version}`)
      exigirImagenConservada(limpia, datos.pid)
      limpia.pid = datos.pid
      return `instalado en %LOCALAPPDATA%\\solucode, servicio de fondo en el puerto ${limpia.puerto}, versión ${datos.version}`
    })
    if (!instalada) return

    await paso("modelos", async () => {
      const salida = bien(await correr(limpia.exe, ["models"], { env: limpia.env, cwd: limpia.proyecto }), "models")
      const lista = salida.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).sort()
      const esperados = ["router/liviano", "router/normal", "router/pro"]
      exigir(
        JSON.stringify(lista) === JSON.stringify(esperados),
        `models listó ${JSON.stringify(lista)} y se esperaba exactamente ${JSON.stringify(esperados)}`,
      )
      return lista.join(", ")
    })

    await paso("consulta", async () => {
      const { salida, nuevas } = await consultar(limpia.exe, limpia, router, "HUMO-TEXTO: responde cualquier cosa")
      const agente = revisarConsulta(nuevas[0], version)
      for (const peticion of nuevas) revisarConsulta(peticion, version)
      exigir(salida.stdout.includes(`${router.marca}-texto`), `la respuesta del router no salió por la terminal:\n${recorte(salida.stdout)}`)
      const modelos = [...new Set(nuevas.map((p) => p.cuerpo?.model))].join(", ")
      const datos = await info(limpia.exe, limpia)
      exigir(datos.pid === limpia.pid, "después de la consulta hay otro servicio de fondo: no usó el que había")
      notas.push(`consulta: ${salida.ms} ms; User-Agent «${agente}»; modelos pedidos: ${modelos}`)
      return `${nuevas.length} consulta(s) al router con «${agente}»`
    })

    await paso("herramienta", async () => {
      const { salida, nuevas } = await consultar(limpia.exe, limpia, router, "HUMO-HERRAMIENTA: corre el comando que te pidan", ["--auto"])
      const conResultado = nuevas.find((p) =>
        (p.cuerpo?.messages ?? []).some((m) => Array.isArray(m.content) && m.content.some((parte) => parte?.type === "tool_result")),
      )
      exigir(
        !salida.stdout.includes("SIN-HERRAMIENTA-DE-COMANDOS"),
        `el ejecutable no ofreció una herramienta de comandos al modelo:\n${recorte(salida.stdout)}`,
      )
      exigir(conResultado, `el modelo pidió un comando y nunca recibió su resultado\n--- stdout\n${recorte(salida.stdout)}\n--- stderr\n${recorte(salida.stderr)}`)
      const resultado = JSON.stringify(
        conResultado.cuerpo.messages.flatMap((m) => (Array.isArray(m.content) ? m.content.filter((parte) => parte?.type === "tool_result") : [])),
      )
      exigir(resultado.includes(`${router.marca}-comando`), `el resultado del comando no trae su salida:\n${recorte(resultado)}`)
      exigir(salida.stdout.includes(`${router.marca}-fin`), `la respuesta final no salió por la terminal:\n${recorte(salida.stdout)}`)
      const herramientas = (nuevas[0].cuerpo?.tools ?? []).map((h) => h.name).sort()
      notas.push(`herramientas que el ejecutable ofrece al modelo: ${herramientas.join(", ")}`)
      return `el comando corrió y su salida volvió al modelo (${herramientas.length} herramientas ofrecidas)`
    })
  } finally {
    if (limpia) await detenerServicio(limpia.exe, limpia)
  }

  if (args.anterior) {
    let mezcla
    try {
      await paso("actualizacion", async () => {
        const anterior = extraer(path.resolve(args.anterior), path.join(raiz, "anterior")).exe
        // La misma instalación para las dos versiones: el ejecutable instalado cambia y lo demás queda.
        mezcla = await instalacion("actualizacion", router, anterior)
        const instalado = mezcla.exe
        const dice = async (que) => bien(await correr(instalado, ["--version"], { env: mezcla.env, cwd: mezcla.proyecto, plazo: 120_000 }), que).stdout.trim()
        const versionAnterior = /^solucode v(\d+\.\d+\.\d+(?:-solucode\.\d+)?)\s/.exec(await dice("--version del anterior"))?.[1]
        exigir(versionAnterior, "el ejecutable anterior no dice su versión")
        exigir(versionAnterior !== version, `el anterior y el nuevo son la misma versión (${version}): no hay actualización que probar`)
        // 1. Quien tenía la versión anterior: su servicio queda de fondo, con su base.
        bien(await correr(instalado, ["service", "start"], { env: mezcla.env, cwd: mezcla.proyecto }), "service start del anterior")
        await consultar(instalado, mezcla, router, "HUMO-TEXTO: sesión de la versión anterior")
        const antes = await info(instalado, mezcla)
        exigir(antes.version === versionAnterior, `el servicio anterior dice ${antes.version}`)
        exigirImagenConservada(mezcla, antes.pid)
        const deAntes = await sesiones(instalado, mezcla)
        exigir(deAntes.length === 1, `la versión anterior dejó ${deAntes.length} sesiones y se esperaba 1`)
        // 2. Llega la versión nueva con ese servicio vivo: el ejecutable se cambia como lo cambia el actualizador, y
        //    la terminal nueva habla con el servicio anterior.
        const como = reemplazar(exe, instalado)
        const nueva = await dice("--version después de cambiar el ejecutable")
        exigir(nueva === `solucode v${version} (Solutoria)`, `después de cambiar el ejecutable, --version dice «${nueva}» y se esperaba la ${version}`)
        const mezclado = await info(instalado, mezcla)
        exigir(
          mezclado.version === versionAnterior && mezclado.pid === antes.pid,
          `se esperaba que la versión nueva usara el servicio anterior (${versionAnterior}, pid ${antes.pid}) y usó ${mezclado.version}, pid ${mezclado.pid}`,
        )
        const cruzada = await consultar(instalado, mezcla, router, "HUMO-TEXTO: terminal nueva con el servicio anterior")
        exigir(cruzada.salida.stdout.includes(`${router.marca}-texto`), `la terminal nueva no mostró la respuesta con el servicio anterior:\n${recorte(cruzada.salida.stdout)}`)
        const mezcladas = await sesiones(instalado, mezcla)
        exigir(
          mezcladas.length === 2 && deAntes.every((id) => mezcladas.includes(id)),
          `con el servicio anterior se esperaban 2 sesiones, la de antes incluida, y hay ${JSON.stringify(mezcladas)} (antes: ${JSON.stringify(deAntes)})`,
        )
        // 3. El servicio anterior se va y el nuevo abre la base que dejó.
        await detenerServicio(instalado, mezcla)
        bien(await correr(instalado, ["service", "start"], { env: mezcla.env, cwd: mezcla.proyecto }), "service start del nuevo")
        const despues = await consultar(instalado, mezcla, router, "HUMO-TEXTO: servicio nuevo con la base anterior")
        exigir(despues.salida.stdout.includes(`${router.marca}-texto`), `el servicio nuevo no respondió sobre la base anterior:\n${recorte(despues.salida.stdout)}`)
        const ahora = await info(instalado, mezcla)
        exigir(ahora.version === version, `tras detener el servicio anterior, el servicio dice ${ahora.version} y se esperaba ${version}`)
        exigirImagenConservada(mezcla, ahora.pid)
        const finales = await sesiones(instalado, mezcla)
        exigir(
          finales.length === 3 && mezcladas.every((id) => finales.includes(id)),
          `tras actualizar se esperaban 3 sesiones, las 2 de antes incluidas, y hay ${JSON.stringify(finales)} (antes: ${JSON.stringify(mezcladas)})`,
        )
        notas.push(
          `actualización: de ${versionAnterior} a ${version}; con el servicio anterior abierto el ejecutable se cambió ${como}, la terminal nueva habló con ese servicio y el servicio nuevo abrió su base`,
        )
        return `de ${versionAnterior} a ${version}: ejecutable cambiado con el servicio anterior abierto, terminal nueva con ese servicio, y base anterior con servicio nuevo, con sus 3 sesiones`
      })
    } finally {
      if (mezcla) await detenerServicio(mezcla.exe, mezcla)
    }
  }

  const rutas = [...new Set(router.peticiones.map((p) => `${p.metodo} ${p.ruta}`))].sort()
  notas.push(`lo que el ejecutable le pidió al router: ${rutas.join(", ") || "nada"}`)
  await router.cerrar()
}

function informe() {
  const fallas = resultados.filter((r) => !r.bien)
  const lineas = [
    args.repartida
      ? `## SOLUCODE ${args.version}: actualización desde el router de producción`
      : `## Prueba de humo de solucode.exe ${args.version}`,
    "",
    fallas.length > 0
      ? `**Fallaron ${fallas.length} de ${resultados.length} pasos.**`
      : resultados.length === 1
        ? "El paso pasó."
        : `Los ${resultados.length} pasos pasaron.`,
    "",
    "| Paso | Resultado | Tiempo | Detalle |",
    "| --- | --- | --- | --- |",
    ...resultados.map(
      (r) =>
        `| ${r.nombre} | ${r.bien ? "bien" : "**falla**"} | ${(r.ms / 1000).toFixed(1)} s | ${r.bien ? r.detalle.replaceAll("|", "\\|") : "ver abajo"} |`,
    ),
    "",
    ...notas.map((n) => `- ${n}`),
  ]
  for (const falla of fallas) lineas.push("", `### Falla: ${falla.nombre}`, "", "```", falla.detalle, "```")
  return `${lineas.join("\n")}\n`
}

let salida = 1
try {
  await principal()
  salida = resultados.length > 0 && resultados.every((r) => r.bien) ? 0 : 1
} catch (error) {
  console.error(error)
} finally {
  barrer()
  const texto = informe()
  console.log(`\n${texto}`)
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto)
  if (args.conserva) console.log(`carpeta de la prueba: ${raiz}`)
  else
    try {
      fs.rmSync(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
    } catch (error) {
      console.log(`no se pudo borrar ${raiz}: ${error.message}`)
    }
}
process.exit(salida)
