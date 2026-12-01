// Arnés local de capturas: dibuja la TUI real con datos de ejemplo y guarda cada cuadro como JSON.
// No forma parte del parche. CAPTURAS_DIR dice dónde guardar; CAPTURAS_TEMA elige el tema.
import { test } from "bun:test"
import { createTestRenderer } from "@opentui/core/testing"
import { Effect, FileSystem } from "effect"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { createEventStream, createFetch, json } from "./fixture/tui-client"
import { tmpdir } from "./fixture/fixture"
import { waitForHighlightedFrame } from "./fixture/frame"

const out = process.env.CAPTURAS_DIR ?? ""
const tema = process.env.CAPTURAS_TEMA || undefined
const saludo = "Buenas tardes, Víctor. Que la sobremesa no se note en el código."

const parche = [
  "@@ -41,9 +41,13 @@ func Reprogramar(tx *sql.Tx, reserva Reserva, nueva time.Time) error {",
  " \tif err := validarHorario(tx, reserva.SucursalID, nueva); err != nil {",
  " \t\treturn err",
  " \t}",
  "-\tid, err := trabajos.Encolar(tx, \"turnik.recordatorio\", reserva.ID, nueva.Add(-24*time.Hour))",
  "-\tif err != nil {",
  "-\t\treturn err",
  "+\t// El recordatorio anterior se anula en la misma transacción: si no, quedan dos.",
  "+\tif err := trabajos.Anular(tx, reserva.RecordatorioID); err != nil {",
  "+\t\treturn fmt.Errorf(\"anular recordatorio: %w\", err)",
  "+\t}",
  "+\tid, err := trabajos.Encolar(tx, \"turnik.recordatorio\", reserva.ID, nueva.Add(-24*time.Hour))",
  "+\tif err != nil {",
  "+\t\treturn fmt.Errorf(\"encolar recordatorio: %w\", err)",
  " \t}",
  " \treturn guardarRecordatorio(tx, reserva.ID, id)",
  " }",
  "",
].join("\n")

const respuesta = [
  "## Causa",
  "",
  "Al reprogramar se encolaba un recordatorio nuevo **sin anular el anterior**: quedaban dos trabajos para la misma reserva.",
  "",
  "## Cambio",
  "",
  "- `Reprogramar` anula el trabajo pendiente dentro de la misma transacción.",
  "- La prueba `TestReprogramarNoDuplica` cubre el caso y pasa.",
  "",
  "```go",
  "if err := trabajos.Anular(tx, reserva.RecordatorioID); err != nil {",
  "\treturn fmt.Errorf(\"anular recordatorio: %w\", err)",
  "}",
  "```",
].join("\n")

type Escena = {
  nombre: string
  ancho: number
  alto: number
  modo: "dark" | "light"
  sesion?: "lista" | "trabajando"
  detalle?: "low" | "medium" | "high"
  teclas?: (setup: Awaited<ReturnType<typeof createTestRenderer>>) => Promise<void>
  hasta: (frame: string) => boolean
}

async function capturar(escena: Escena) {
  await using root = await tmpdir()
  const home = path.join(root.path, "home")
  const directory = path.join(home, "git", "conversusgo")
  await mkdir(directory, { recursive: true })
  const project = { id: "proj_demo", directory, canonical: directory }
  const location = { directory, project }
  const ahora = Date.now()
  const session = {
    id: "ses_demo",
    title: "Recordatorio duplicado al reprogramar",
    projectID: project.id,
    location: { directory },
    cost: 0,
    tokens: { input: 18400, output: 2100, reasoning: 0, cache: { read: 0, write: 0 } },
    time:
      escena.sesion === "trabajando"
        ? { created: ahora - 80_000, updated: ahora - 66_000, busy: ahora - 66_000, idle: ahora - 67_000 }
        : { created: ahora - 80_000, updated: ahora - 1_000 },
  }
  const herramienta = (id: string, name: string, input: unknown, metadata: unknown = {}) => ({
    type: "tool",
    id,
    name,
    time: { created: ahora - 60_000, completed: ahora - 59_000 },
    state: { status: "completed", input, content: [], metadata },
  })
  const pasos = [
    { type: "text", text: "Voy a revisar cómo se encolan los recordatorios al reprogramar una reserva." },
    herramienta("t1", "read", { path: path.join(directory, "apps/turnik/reservas/recordatorio.go") }),
    herramienta("t2", "grep", { pattern: "trabajos.Encolar", path: path.join(directory, "apps/turnik") }, { matches: 4 }),
    herramienta(
      "t3",
      "edit",
      { path: path.join(directory, "apps/turnik/reservas/reprogramar.go") },
      {
        files: [
          {
            type: "update",
            file: "apps/turnik/reservas/reprogramar.go",
            filePath: path.join(directory, "apps/turnik/reservas/reprogramar.go"),
            patch: parche,
            additions: 7,
            deletions: 3,
          },
        ],
      },
    ),
  ]
  const messages =
    escena.sesion === "trabajando"
      ? [
          {
            id: "msg_user",
            type: "user",
            text: "El recordatorio de una reserva sale dos veces cuando el cliente cambia la hora. Encuentra por qué y corrígelo.",
            time: { created: ahora - 66_000 },
          },
          {
            id: "msg_answer",
            type: "assistant",
            agent: "build",
            model: { providerID: "router", id: "pro" },
            time: { created: ahora - 66_000 },
            content: [
              ...pasos,
              {
                type: "tool",
                id: "t4",
                name: "shell",
                time: { created: ahora - 4_000 },
                state: {
                  status: "running",
                  input: { command: "go test -short -run TestReprogramar ./apps/turnik/reservas/" },
                  content: [],
                  metadata: { output: "=== RUN   TestReprogramarNoDuplica\n--- PASS: TestReprogramarNoDuplica (0.03s)\n" },
                },
              },
            ],
          },
        ]
      : [
          {
            id: "msg_user",
            type: "user",
            text: "El recordatorio de una reserva sale dos veces cuando el cliente cambia la hora. Encuentra por qué y corrígelo.",
            time: { created: ahora - 80_000 },
          },
          {
            id: "msg_answer",
            type: "assistant",
            agent: "build",
            model: { providerID: "router", id: "pro" },
            finish: "stop",
            time: { created: ahora - 79_000, completed: ahora - 2_000 },
            tokens: { input: 18400, output: 2100, reasoning: 0, cache: { read: 0, write: 0 } },
            content: [
              ...pasos,
              herramienta(
                "t4",
                "shell",
                { command: "go test -short -run TestReprogramar ./apps/turnik/reservas/" },
                { output: "ok  \tconversusgo/apps/turnik/reservas\t0.412s\n", exit: 0 },
              ),
              { type: "text", text: respuesta },
            ],
          },
        ]

  const setup = await createTestRenderer({ width: escena.ancho, height: escena.alto, kittyKeyboard: true })
  await setup.renderer.setupTerminal()
  setup.renderer.start()
  const ready = Promise.withResolvers<void>()
  const calls = createFetch(async (url) => {
    if (url.pathname === "/api/v1/saludo") return json({ texto: saludo })
    if (url.pathname === "/api/location") return json(location)
    if (url.pathname === "/api/vcs") return json({ location, data: { branch: { current: "turnik-recordatorio", default: "main" } } })
    if (url.pathname === "/api/fs/list" || url.pathname === "/api/shell") return json({ location, data: [] })
    if (url.pathname === "/api/mcp")
      return json({
        location,
        data: [
          { name: "playwright", status: { status: "connected" } },
          { name: "tareko", status: { status: "connected" } },
        ],
      })
    if (url.pathname === "/api/agent")
      return json({
        location,
        data: [
          { id: "build", mode: "primary", hidden: false, permissions: [] },
          { id: "plan", mode: "primary", hidden: false, permissions: [] },
        ],
      })
    if (url.pathname === "/api/provider") return json({ location, data: [{ id: "router", name: "Router" }] })
    if (url.pathname === "/api/model")
      return json({
        location,
        data: [
          { id: "pro", providerID: "router", name: "Modelo Pro", variants: [], limit: { context: 200000, output: 32000 } },
          { id: "normal", providerID: "router", name: "Modelo Normal", variants: [], limit: { context: 200000, output: 32000 } },
        ],
      })
    if (!escena.sesion) return undefined
    if (url.pathname === "/api/session") return json({ data: [session], cursor: {} })
    if (url.pathname === `/api/session/${session.id}`) return json({ data: session })
    if (url.pathname === `/api/session/${session.id}/message`) return json({ data: messages.toReversed(), cursor: {} })
    if (url.pathname === "/api/session/active")
      return json({ data: escena.sesion === "trabajando" ? { [session.id]: {} } : {} })
    if (url.pathname === `/api/session/${session.id}/inbox` || url.pathname === `/api/session/${session.id}/permission`)
      return json({ data: [] })
    return undefined
  }, createEventStream())
  const server = Bun.serve({ port: 0, idleTimeout: 0, fetch: (request) => calls.fetch(request) })
  process.env.ROUTER_LLAVE = "llave-demo"
  process.env.SOLUCODE_ROUTER_URL = server.url.toString()
  const { run } = await import("../src/app")
  const task = Effect.runPromise(
    run({
      app: { name: "solucode", version: "2.4.2-solucode.10", channel: "latest" },
      server: { endpoint: { url: server.url.toString() } },
      config: {
        get: async () => ({
          animations: false,
          tabs: { enabled: false },
          ...(escena.detalle ? { session: { verbosity: escena.detalle } } : {}),
          experimental: { "solucode-suggestions": false },
          theme: { ...(tema ? { name: tema } : {}), mode: escena.modo },
        }),
        update: async () => ({}),
      },
      packages: { prepare: async () => ({ directory: "" }) },
      terminalHandoff: async () => ({ renderer: setup.renderer, mode: escena.modo, complete: ready.resolve }),
      args: escena.sesion ? { sessionID: session.id } : {},
      log: () => {},
    }).pipe(
      Effect.provide(Global.layerWith({ home, state: path.join(root.path, "state") })),
      Effect.provide(FileSystem.layerNoop({})),
    ),
  )
  try {
    await ready.promise
    await waitForHighlightedFrame(setup, escena.hasta, { timeout: 15_000 } as never)
    if (escena.teclas) await escena.teclas(setup)
    await Bun.sleep(400)
    await setup.renderOnce()
    const spans = setup.captureSpans()
    await mkdir(out, { recursive: true })
    await writeFile(path.join(out, `${escena.nombre}.json`), JSON.stringify(spans))
    await writeFile(path.join(out, `${escena.nombre}.txt`), setup.captureCharFrame())
  } finally {
    delete process.env.ROUTER_LLAVE
    delete process.env.SOLUCODE_ROUTER_URL
    setup.renderer.destroy()
    await task
    await server.stop()
  }
}

const escenas: Escena[] = [
  { nombre: "inicio", ancho: 110, alto: 32, modo: "dark", hasta: (f) => f.includes("Modelo Pro") && f.includes("sobremesa") },
  {
    nombre: "sesion",
    ancho: 110,
    alto: 46,
    modo: "dark",
    sesion: "lista",
    detalle: "high",
    hasta: (f) => f.includes("Causa") && f.includes("Anular"),
  },
  {
    nombre: "trabajando",
    ancho: 110,
    alto: 30,
    modo: "dark",
    sesion: "trabajando",
    hasta: (f) => f.includes("esc"),
  },
  {
    nombre: "comandos",
    ancho: 110,
    alto: 32,
    modo: "dark",
    hasta: (f) => f.includes("Modelo Pro"),
    teclas: async (setup) => {
      setup.mockInput.pressKey("p", { ctrl: true })
      await setup.waitForFrame((f) => /[Cc]ommands|[Cc]omandos/.test(f))
    },
  },
  { nombre: "inicio-claro", ancho: 110, alto: 32, modo: "light", hasta: (f) => f.includes("Modelo Pro") && f.includes("sobremesa") },
  {
    nombre: "sesion-claro",
    ancho: 110,
    alto: 46,
    modo: "light",
    sesion: "lista",
    detalle: "high",
    hasta: (f) => f.includes("Causa") && f.includes("Anular"),
  },
  { nombre: "inicio-angosto", ancho: 60, alto: 26, modo: "dark", hasta: (f) => f.includes("Modelo Pro") },
  { nombre: "inicio-80x24", ancho: 80, alto: 24, modo: "dark", hasta: (f) => f.includes("Modelo Pro") && f.includes("sobremesa") },
  { nombre: "inicio-44x20", ancho: 44, alto: 20, modo: "dark", hasta: (f) => f.includes("Modelo Pro") },
  { nombre: "inicio-36x14", ancho: 36, alto: 14, modo: "dark", hasta: (f) => f.includes("Modelo") },
]

const solo = process.env.CAPTURAS_SOLO?.split(",")
for (const escena of escenas) {
  if (solo && !solo.includes(escena.nombre)) continue
  test.skipIf(!out)(`captura ${escena.nombre}`, () => capturar(escena), 60_000)
}
