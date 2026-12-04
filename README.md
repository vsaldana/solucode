# SOLUCODE

SOLUCODE es OpenCode (licencia MIT, [anomalyco/opencode](https://github.com/anomalyco/opencode)) con la marca de Solutoria.

Conserva la configuración (`%ProgramData%\opencode`, `~/.config/opencode`) y las variables `OPENCODE_*`. Los cambios están en `parches/`:

- con Modelo Liviano, el razonamiento sin firma vuelve al modelo, la herramienta de comandos habla PowerShell, una búsqueda o un listado que no muestra nada dice qué significa y el entorno nombra los programas instalados. Las instrucciones van en dos partes, la de la persona y la del proyecto, para que la caché sirva en otro proyecto (secciones Modelo Liviano y Caché por orden).
- el logo lleva un sigma blanco sobre un círculo turquesa antes de SOLUCODE; se adapta al ancho de la terminal y también aparece al cerrar;
- el comando es `solucode`, y `solucode --version` dice `solucode v2.4.4-solucode.2 (Solutoria)`. El actualizador exige `solucode v<versión>` seguido de un espacio, así que el sufijo se conserva;
- el título de la ventana dice SOLUCODE;
- mientras la terminal está abierta, descarga en segundo plano las versiones nuevas aprobadas por el router, sin opción de desactivarlo; quedan instaladas para la próxima apertura. `solucode upgrade` permite comprobar e instalar manualmente esa misma versión aprobada.
- al terminar una respuesta, puede sugerir el próximo mensaje; Tab o flecha derecha lo copia al editor, donde se puede modificar antes de enviarlo con Enter. Escribir descarta la sugerencia.
- los modelos del router no ofrecen selector ni comandos de esfuerzo; ese ajuste se administra en `router.conversus.digital`.
- durante una ejecución se ve la herramienta actual, avances parciales y el tiempo transcurrido junto al indicador inferior izquierdo, incluso con las animaciones desactivadas.
- si la carpeta de trabajo es la carpeta personal, un aviso sobre el cuadro de escritura pide cambiarse a la carpeta del proyecto.
- al abrirse, bajo el logo, saluda con el primer nombre de la persona y una frase de la hora o del calendario de Chile que arma el router.
- se usa solo desde la terminal: la versión web de OpenCode no está disponible.
- pregunta antes de editar y de correr comandos, y `/yolo` acepta todo en una sesión (ver «Permisos»).
- carga `AGENTS.md`, `CLAUDE.md` y las skills del repo, pero no su configuración (ver «Instrucciones y skills del repo»).
- mientras el agente trabaja, lo que se está leyendo no baja (sección Lectura estable).
- busca primero en la carpeta de trabajo y no recorre discos ni carpetas enteras. Una búsqueda se detiene a los 120 segundos como máximo, también en el fondo, y devuelve lo que alcanzó a encontrar. Un comando que no es búsqueda pasa al fondo y termina (sección Búsquedas acotadas).
- junto al nombre del modelo muestra cuánto le queda hoy del cupo diario. Agotado, dice que sigue con Liviano (sección Cupo diario).

## Solo la terminal

Desde `.11` la versión web de OpenCode no está disponible. La terminal usa un servicio local (`serve --service` o
`serve --stdio`) que en OpenCode también sirve una página web. En SOLUCODE ese servicio:

- no entrega la página ni los enlaces de `/auth/connect`, y responde 403 a todo pedido con marca de navegador: `Origin`,
  `Sec-Fetch-*`, `Sec-CH-UA*` o un `User-Agent` de navegador (`packages/cli/src/services/solucode-web.ts`);
- no abre el túnel de acceso remoto, aunque la configuración lo traiga encendido.

`solucode pair`, `service set remote true` y `serve` a mano (también `serve --service --port 4096`) terminan con
"La versión web no está disponible en SOLUCODE". `/pair` y `/web` salen de la terminal. Un proxy local que borre las
cabeceras podría saltarse el rechazo: no es una barrera contra quien lo haga a propósito.

**Editores.** Desde `.12`, `solucode acp`, el modo con que OpenCode se conecta a editores, termina con un mensaje que manda
a la terminal. La terminal integrada del editor sirve. El código de `packages/cli/src/acp` queda sin uso, y sus pruebas
`test/acp/*.subprocess.test.ts`, que lanzan el comando, fallarían: `script/probar.sh` no las corre.

**Marca del router.** Al primer mensaje, el servicio pide una marca al azar (`POST /api/v1/marca` del router, con la
llave de `ROUTER_LLAVE`) y la manda en `X-Solucode-Marca` en cada consulta al proveedor `router`. La renueva a la mitad
de su vigencia. Va en una cabecera y no en el prompt, para no romper la caché del proveedor. Si el router no la entrega
en 2 segundos, la consulta sigue sin marca. Las sugerencias ahora mandan también el `User-Agent` de SOLUCODE.

La interfaz de la `.10` (el tema `solucode` y la pantalla de inicio nueva) salió en la `.11`: se ve como la `.9`.

## Permisos

Lo pidió Víctor el 02-12-2026. Desde `.14`:

- Pregunta antes de editar, correr un comando, abrir una URL (`webfetch`) o usar una herramienta MCP. Leer, buscar,
  cargar una skill y lanzar un subagente no preguntan. `git status`, `git diff` y `git log` tampoco. Leer un `.env` sí.
- Los subagentes siguen las mismas reglas. `explore` ya no corre comandos sin preguntar.
- **Allow always** guarda la regla para ese proyecto, como en OpenCode.
- `/yolo` acepta todo en la sesión abierta y sus subagentes, y lo apaga si se repite. En el inicio vale para la sesión que
  se cree ahí. No se guarda: una sesión nueva, o abrir otra vez la terminal, vuelve a preguntar. Encendido, el cuadro de
  escritura muestra **YOLO**.
- La opción "Permissions" salió de `/settings` y `session.permissions: autoaccept` de `cli.json` ya no cuenta.
- `solucode run` no tiene a quién preguntar: rechaza lo que pediría permiso, salvo con `--auto`.

Las reglas base están en `packages/schema/src/agent.ts`. Quien escriba `permissions` en su
`~/.config/opencode/opencode.jsonc` puede cambiarlas en su equipo: la configuración protegida no las fija.

## Instrucciones y skills del repo

El instalador deja `OPENCODE_DISABLE_PROJECT_CONFIG=1` para que el `opencode.json` de un repo no sume modelos. En OpenCode
eso apaga también el `AGENTS.md` y las skills del repo. SOLUCODE sí los carga con la variable en 1:

- `AGENTS.md` y, donde no hay, `CLAUDE.md`.
- `skills/` dentro de `.claude`, `.agents` y `.opencode`. Una skill trae nombre, descripción y texto, sin modelos.

Del repo no entra nada más: ni `opencode.json`, ni agentes, comandos, plugins, servidores MCP o permisos. Se probó el
02-12-2026 contra un router falso, con un repo que sumaba un modelo, un agente y `permissions: allow`.

## Aviso de carpeta personal

El 30-11-2026 un desarrollador abrió SOLUCODE en `C:\Users\<usuario>`, que era un repositorio git. El router
respondió cada mensaje en menos de dos segundos, pero la pantalla quedó en "Esperando respuesta". Antes de mostrar
la primera parte de una respuesta, OpenCode espera la copia de la carpeta de trabajo que usa para deshacer cambios
(`packages/core/src/session/runner/step.ts`). Con la carpeta personal como repositorio, esa copia es el perfil
entero y no termina.

Desde `.6`, cuando la carpeta de trabajo es la carpeta personal, sobre el cuadro de escritura aparece un aviso en
el color de advertencia, en el inicio y dentro de una sesión. Pide escribir `/cd` con la carpeta del proyecto, o
cerrar SOLUCODE y abrirlo desde esa carpeta. Si la carpeta personal tiene `.git`, el aviso dice también que la
respuesta se puede quedar esperando. Una subcarpeta de la carpeta personal no lleva aviso, porque la copia abarca
solo la carpeta de trabajo. El aviso no cambia el funcionamiento ni la copia.

## Lectura estable

Lo pidió un desarrollador el 03-12-2026. Cuando SOLUCODE leía un archivo, pedía un permiso o mostraba un aviso, el
texto se movía y perdía el punto donde iba leyendo. Con la conversación pegada al fondo, lo que se achica bajo el
texto lo baja, y lo siguiente que crece lo vuelve a subir. Desde `.15`:

- Mientras la sesión corre y la persona sigue el final, la conversación no se achica. Lo que se va, como la vista de
  una edición que termina, queda como espacio en blanco al final, y lo siguiente que llega lo ocupa antes de mover
  algo.
- Mientras la sesión corre, el pie tampoco se achica: el cuadro de escritura, los permisos y las sugerencias. Un
  permiso más alto que el cuadro de escritura sube el texto la primera vez. Al responderlo, el texto se queda donde
  está y el espacio que sobra queda sobre el cuadro de escritura. El permiso siguiente lo ocupa sin mover nada.
- El blanco que quedó al terminar sigue hasta el próximo envío. Soltarlo al terminar bajaría el texto justo cuando se
  lee la respuesta final.
- Todo vuelve a su tamaño al enviar un mensaje o volver al final. Lo mismo al alejarse del final, navegar entre
  mensajes, cambiar el tamaño de la terminal o el ancho del texto (el panel lateral), cambiar cómo se muestra la
  conversación, abrir o cerrar un grupo o deshacer. Abrir o cerrar el composer suelta el pie.
- Los argumentos de leer y buscar (`read`, `glob`, `grep`, `list` y `skill`) ya no se muestran mientras llegan. Eran
  dos líneas que se iban al empezar la herramienta.

El código está en `packages/tui/src/routes/session/reading-floor.ts` y las pruebas en
`packages/tui/test/solucode-texto-fijo.test.tsx`. En la primera, sin el cambio, el texto baja cuatro líneas al
responder un permiso y otras cuatro al terminar una edición. Las otras cinco cubren el panel lateral, la navegación, una
conversación corta, el composer y el salto al primer mensaje. Son los casos que encontraron dos revisiones
independientes antes de publicar, en que la pantalla quedaba en blanco, el texto se salía o la navegación no
funcionaba.

## Saludo al abrir

Desde `.8`, la pantalla de inicio muestra bajo el logo un saludo con el primer nombre de la persona, como
"Buenas tardes, Víctor. Que la sobremesa no se note en el código." Lo arma el router en `GET /api/v1/saludo`, con
la llave de `ROUTER_LLAVE`, según la hora, el día, los feriados de Chile y si la persona vuelve después de 7 días o
más sin consultar. Las frases viven en el router (`apps/router/saludo.go` de conversusgo): cambiarlas no pide una
versión nueva de SOLUCODE.

SOLUCODE pide el saludo una vez por apertura y espera a lo más 2 segundos. Sin llave, sin red, con un router que no
tenga la ruta o que tarde más, saluda por la hora del equipo sin nombre ("Buenos días", "Buenas tardes" o "Buenas
noches"). El cuadro para escribir no espera el saludo, y su línea queda reservada desde el principio para que nada
salte. `SOLUCODE_ROUTER_URL` cambia la dirección del router, para las pruebas.

## Consejos en el panel lateral

Desde `.16`, el panel lateral de una sesión termina con dos bloques. Arriba, fijos, los consejos de seguridad: no
pegar contraseñas, llaves ni tokens, no compartir datos personales de clientes y revisar cada cambio antes de
aceptarlo. Debajo, un consejo de uso (`/undo`, `/compact`, `@archivo`...) que cambia cada tres minutos. Los textos
viven en el router (`GET /api/v1/consejos`, `apps/router/consejos.go` de conversusgo): cambiarlos no pide una versión
nueva de SOLUCODE.

SOLUCODE los pide una vez por apertura, con la llave de `ROUTER_LLAVE`, y espera a lo más 3 segundos. Descarta los
textos de más de 160 caracteres. Sin llave, sin red o con un router que no tenga la ruta, muestra los consejos de
seguridad que trae y ninguno de uso. El código está en `packages/tui/src/component/tips-client.ts` y
`packages/tui/src/feature-plugins/sidebar/consejos.tsx`, y las pruebas en `packages/tui/test/tips.test.tsx`.

## Modelo Liviano

Lo pidió Víctor el 03-12-2026. Modelo Liviano (`liviano` en el router) es DeepSeek V4.1 Flash por OpenRouter, con
esfuerzo alto fijado en el router. Ese día se estudió Reasonix, un agente que funciona muy bien con Flash, y Víctor
aprobó traer cinco de sus prácticas. Desde `.18`:

- **El razonamiento vuelve sin firma.** OpenRouter entrega el razonamiento de Flash con la firma vacía, y OpenCode lo
  descartaba en el turno siguiente. En una prueba real, el modelo pensó un número antes de usar una herramienta. Con el
  razonamiento devuelto lo recordó. Sin él, inventó otro. La configuración ya aceptaba
  `"compatibility": { "requireSignature": false }`, pero el esquema lo borraba al leerla. Ahora llega hasta el pedido.
  Va solo en el modelo `liviano`, nunca en el proveedor `router`. Puesto en el proveedor, Modelo Normal recibiría un
  razonamiento sin firma después de cambiar desde Liviano, y Anthropic lo rechaza. La configuración del PC de Víctor ya
  lo trae en `liviano`. Sin el ajuste, nada cambia. Va en `packages/schema/src/model-compatibility.ts`.
- **Comandos para Windows.** Cuando el shell es PowerShell, la descripción de la herramienta da lo que cambia respecto
  de bash: `$null` en vez de `/dev/null`, `$env:NOMBRE`, y `Select-Object -First` o `-Last` en vez de head y tail. Pide
  leer archivos con la herramienta de lectura y no con `Get-Content`, `cat` o `type`. Pide buscar con glob y grep y no
  con `Get-ChildItem -Recurse`, `Select-String` o `findstr`. En Windows PowerShell 5.1 (`powershell.exe`) dice además
  que `&&` y `||` no existen y qué usar en su lugar. Un comando que los usa fuera de comillas se rechaza antes de pedir
  permiso y antes de correr. El mensaje da la alternativa: `;` para seguir pase lo que pase, o `if ($?) { ... }` para
  seguir solo si el anterior funcionó. PowerShell 7 los acepta, y ahí no se rechaza nada. La revisión salta comillas,
  también las tipográficas, here-strings, comentarios y el acento grave. Un `#` después de una comilla que cierra abre
  un comentario, como en PowerShell. Un `--%` no los esconde: Windows PowerShell 5.1 rechaza `cmd /c --% a && b`
  igual, y SOLUCODE también. Va en `packages/core/src/shell/windows-powershell.ts` y en dos tramos de
  `packages/core/src/tool/plugin/shell.ts`: una línea en la descripción y el rechazo al comienzo de `execute`.
- **Sin coincidencias.** Cuando un comando que solo lee termina sin mostrar nada, con código 0 o 1, el resultado ya no
  dice solo "(no output)". Agrega que en una búsqueda o una prueba de archivo eso significa que no hubo coincidencias,
  que en un listado significa que la carpeta está vacía y que repetirlo da lo mismo. Que la línea solo lee lo decide el
  clasificador de Búsquedas acotadas (`ShellSearch`), y además algún comando tiene que buscar, probar o listar:
  `Select-String`, `findstr`, `Get-ChildItem`, `Test-Path`, `rg`, `grep`, `find`, `ls` y otros. En PowerShell, `where`
  es `Where-Object`, un filtro, y no cuenta. `where.exe` sí. Un `find` con `-delete`, `-exec`, `-ok` o `-fprint` no es
  búsqueda. Leer un archivo vacío tampoco. Reasonix lo agregó por una sesión que repitió la misma búsqueda seis veces.
  Va en `packages/core/src/shell/result.ts`.
- **Programas instalados.** El bloque de entorno dice cuáles de git, rg, python, node, npm, bun, gh, docker, go y
  dotnet están en el PATH. Los busca sin ejecutarlos, en ese orden y una vez por proceso, para que el texto no cambie
  entre pedidos. La búsqueda parte al abrir la carpeta y el arranque no la espera. Solo nombra los que encuentra:
  busca en el PATH del servicio, que puede no tener un programa que la terminal sí tiene. Va en
  `packages/core/src/instructions/builtins.ts`.
- **Sugerencias completas.** Con Liviano, las sugerencias del próximo mensaje salían cortadas a mitad de frase, como
  "¿Puedes sincronizar el reloj del servidor". Pedían 128 tokens y Flash los gastaba razonando. Ahora piden 1.024.
  Contra el router real, la sugerencia sale completa en 2 segundos y usa 149 tokens. Opus en esfuerzo bajo usa 52 con
  cualquier tope, así que su costo no cambia. Si una respuesta igual llega cortada por el tope, no se muestra. La
  terminal no recibe la razón del corte, así que la descarta el servicio, en `packages/core/src/generate.ts`.

Lo que no cubre:

- El rechazo de `&&` mira el shell que elige la herramienta. Con una máquina pareada (`machines`), el comando corre
  allá con `sh`, pero el rechazo aplica igual. Ahí también hay que usar `;`.
- "Sin coincidencias" no reconoce `git grep` ni un comando dentro de `cmd /c`. Ahí sigue saliendo "(no output)".
- Si buscar los programas tarda más de 2 segundos, la línea falta hasta reiniciar SOLUCODE. Un programa instalado con
  SOLUCODE abierto tampoco aparece hasta reiniciarlo.
- Un python que solo abre la Microsoft Store no cuenta como instalado. Uno instalado desde la Store tampoco, porque
  aparece solo como alias.
- Las sesiones abiertas antes de `.18` reciben una vez el bloque de entorno de nuevo, como actualización de
  instrucciones, porque ahora nombra los programas.

Las pruebas que no arman comandos de PowerShell están en `packages/core/test/solucode-liviano.test.ts` (rechazo,
descripción, sin coincidencias y programas), `test/config/provider.test.ts` (de la configuración al pedido de
Anthropic, sin red), `test/generate.test.ts` (el tope y la sugerencia cortada) y `test/instructions/builtins.test.ts`
(el bloque de entorno). Los casos de comillas tipográficas, `'a'#b` y `--%` se comprobaron antes contra Windows
PowerShell 5.1. `test/tool-shell.test.ts` suma una que solo corre en Windows con `powershell.exe`: lee la descripción,
rechaza `&&` sin pedir permiso y deja pasar `'a && b'`. Todas fallan sin el cambio. La de OpenCode
`permissions compound commands separately` usa `;` en Windows, porque con `&&` el comando ahora se rechaza antes de
pedir permiso.

## Caché por orden

Lo pidió Víctor el 03-12-2026. Se midió la caché de Anthropic con Opus por el router: tres sesiones nuevas con
`solucode run -m router/normal`, una tras otra, dentro de los 5 minutos que dura.

- En una carpeta A, sin caché previa, leyó 0 tokens y escribió 19.510.
- En otra carpeta B leyó 6.113 y escribió 13.397.
- En la carpeta A otra vez leyó 19.510 y escribió 0.

Las herramientas y el prompt base, unos 6.000 tokens, ya se compartían entre proyectos. Lo demás se perdía. Las
instrucciones iniciales iban en un solo bloque del prompt del sistema, con un solo punto de caché al final, y mezclaban
lo de la persona con lo del proyecto: las skills globales y las del repo en una sola lista, el `AGENTS.md` global
junto al del repo, y después la fecha y la carpeta. Anthropic guarda la caché solo en los puntos de caché, así que en
otro proyecto se reescribía el bloque entero. Desde `.18`:

- Las instrucciones siguen en el prompt del sistema, con la misma autoridad, pero en dos partes.
- La parte de la persona trae la fecha, las guías de los servidores MCP, las máquinas, el `AGENTS.md` o `CLAUDE.md`
  global y las skills globales.
- La parte del proyecto trae el bloque de entorno (carpeta, git, temporal y programas), las instrucciones y skills del
  repo, las referencias, las de la carpeta de trabajo, las que llegan por la API y las del agente.
- Un archivo o una skill es del proyecto si está dentro de la carpeta del proyecto o de la de trabajo. Lo demás es de
  la persona, también un `AGENTS.md` en una carpeta sobre el proyecto.
- Un pedido a Anthropic queda con cuatro puntos de caché: el prompt base, que guarda también las herramientas, la parte
  de la persona, la del proyecto y el final de la conversación. Los puntos siguen a las partes que traen
  instrucciones, estén donde estén. Build y General terminan el prompt del sistema con un aviso sobre worktrees
  (`packages/core/src/tool/plugin/opencode.ts`), y ese aviso queda sin punto. El de la persona antes iba en la última
  herramienta, que no sumaba nada porque el prompt base viene justo después. El final de la conversación conserva el
  suyo.
- DeepSeek y OpenRouter cachean por prefijo, sin puntos. A ellos les sirve el orden.
- Los cambios a mitad de sesión siguen llegando igual, como actualización de instrucciones. El texto inicial es el
  mismo en cada pedido de la sesión, y la parte de la persona es la misma en cualquier carpeta.

No se movieron las instrucciones a la conversación, aunque Reasonix lo hace. Reasonix las saca del prompt para que el
prompt y las herramientas sean iguales en todo proyecto. En Anthropic el orden es herramientas, prompt del sistema y
mensajes, y la medición muestra que esa parte ya se compartía. Moverlas no ganaba caché y les bajaba la autoridad. Lo
que faltaba era partir el bloque y ordenarlo.

Lo que no cubre:

- Los puntos se ponen así cuando dos partes o más traen instrucciones (`metadata.experimental.instructions`) y nadie
  puso puntos a mano. Si no, quedan como en OpenCode.
- En un worktree dentro de `.claude/worktrees/`, el `CLAUDE.md` del repo principal queda en la parte de la persona,
  porque está fuera de la carpeta del worktree. Eso solo afecta la caché.
- Una sesión abierta antes de `.18` que tiene skills del repo recibe una vez la lista de skills de nuevo, como
  actualización, porque cada skill guarda ahora si es del proyecto.
- El catálogo de Code Mode, cuando existe, va al comienzo de la parte del proyecto.
- Los modelos que no pasan por el router reciben el mismo orden y las mismas partes. Con Claude directo, por Bedrock o
  por un gateway, el punto de la última herramienta pasa a la parte de la persona. En los demás proveedores la caché no
  cambia.

Las pruebas están en `packages/core/test/solucode-cache.test.ts` (el orden de las partes, la parte de la persona igual
en otra carpeta y los cuatro puntos en un pedido de Anthropic con el aviso real de worktrees al final) y
`packages/ai/test/cache-policy.test.ts` (los puntos según las partes con instrucciones). Fallan sin el cambio. Dos
pruebas de OpenCode en `test/session-runner.test.ts` ahora esperan la fecha y el entorno antes de las skills.

## Cupo diario

Lo pidió Víctor el 03-12-2026, para que el equipo lo vea desde el 04-12-2026. El router lleva un cupo diario
por persona. Cuando se acaba, Modelo Normal y Modelo Pro siguen respondiendo con Flash por detrás, sin error. Desde el
04-12-2026, lo que cada persona no usa de su cupo pasa hora a hora a una bolsa común, de 10:00 a 19:00, y el router toma
de ella por quien agotó el suyo. Antes la bolsa abría a las 15:00. Desde `.18`, la terminal muestra cuánto queda:

- Va al final del renglón del modelo, bajo el cuadro de escritura. Se ve en el inicio y en la sesión, corra o no.
- Con cupo dice "Cupo hoy: 65%". Bajo 1% dice "menos de 1%".
- Tomando de la bolsa dice "Cupo: usando la bolsa del día".
- Agotado dice "Cupo: sigue con Liviano hasta mañana" y nunca 0%, porque sigue respondiendo. Si el router
  renueva otro día, dice "hasta el DD-MM". Antes de las 19:00 la bolsa puede volver a recibir, y con la
  consulta siguiente el renglón pasa a "usando la bolsa del día".
- Si no hay espacio usa la forma corta, como "Cupo: 65%". Si tampoco cabe, no va. Nunca le quita espacio al agente,
  a YOLO ni al nombre del modelo.
- Ocupa una línea que ya existía. Aparecer, cambiar o irse no mueve el texto, también con la lectura estable.
- Desde `.19` nunca nombra el modelo que atiende: dice «Cupo», no el nombre del proveedor. Va en el celeste de la
  marca (`#00ABC1`), atenuado cuando el cuadro de escritura no tiene el foco. Sobre fondo claro se oscurece a
  `#00798A` para que se lea.

Lo saca del campo `cupo_claude` de `GET /api/v1/uso` del router, con la llave de `ROUTER_LLAVE`. Lo pide al abrir, al
terminar cada respuesta (bien, con error o interrumpida) y cada 2 minutos. Va un pedido a la vez, con plazo de 3
segundos. Si se pide otro mientras uno corre, sale uno solo más al terminar. Sin llave, sin red, con error, con un
router que no traiga el campo o que tarde más, no se muestra y no hay errores en pantalla. El pedido sale de la
terminal directo al router: no pasa por el modelo ni toca la caché. `SOLUCODE_ROUTER_URL` cambia la dirección, para las
pruebas.

El código está en `packages/tui/src/component/cupo-client.ts` (pedido, texto y sondeo),
`packages/tui/src/feature-plugins/system/cupo.ts` (cuándo se pide) y `packages/tui/src/component/prompt/metadata.tsx`
(dónde va). Las pruebas están en `packages/tui/test/cupo.test.ts`: el texto en cada estado, cuándo no se muestra, la
llave y el plazo, un pedido a la vez, cuándo se pide y la pantalla de inicio contra un router falso. Fallan sin el
cambio. `test/greeting.test.tsx` contesta también `/api/v1/uso`, porque ahora al abrir se pide el cupo.

Lo que no cubre:

- Un error de red después de un cupo lo saca de la pantalla hasta el pedido siguiente.
- Los textos vienen en SOLUCODE. Cambiarlos pide una versión nueva, a diferencia del saludo y los consejos.
- Dice "Liviano" porque hoy el respaldo es Flash. Si el router cambia el modelo de respaldo, hay que cambiar el texto.
- Quien apague el plugin `solucode.cupo` en su configuración no lo ve.

## Búsquedas acotadas

Lo pidió Víctor el 03-12-2026. Con DeepSeek V4.1 Flash detrás de Modelo Normal, una sesión pasó 12 de sus 16 minutos
en comandos de PowerShell que recorrían carpetas enteras para encontrar un archivo: el perfil de la persona,
OneDrive, Temp y al final todo `C:\`. Cada uno tardó de 1 a 4 minutos, con plazos de hasta 5 minutos que fijó el
propio modelo, y mientras corrían no aparecía nada nuevo en pantalla. Las respuestas del modelo sumaron 2 minutos.
Desde `.17`:

- Las instrucciones del sistema traen la sección `# Searching for files`. Le piden al modelo:
  - buscar primero en la carpeta de trabajo, con las herramientas de búsqueda
  - fuera de ella, no recorrer un disco, la carpeta personal, OneDrive, Temp ni otro árbol grande, sino una carpeta
    puntual y con profundidad limitada
  - no entrar a nada que empiece con `NoClaude`
  - preguntar a la persona después de tres búsquedas que no encuentran un archivo o carpeta, o contar lo que probó
    si no puede preguntar
  - saber que una búsqueda que sigue corriendo al vencer su plazo se detiene, también en el fondo
  - si una búsqueda se detuvo, no repetirla igual, no ampliarla ni pasarla al fondo, sino acotarla a una carpeta o a
    menos profundidad
  - avisar en una línea antes de un comando que puede tardar

  Va en `packages/core/src/session/runner/prompt/system.txt`, que usan Modelo Normal y Modelo Pro en Build, General y
  la compactación, porque `normal` y `pro` no calzan con ningún prompt propio de OpenCode. Explore tiene su prompt
  propio en `packages/core/src/plugin/agent.ts`. Lleva las tres primeras reglas y la de la búsqueda que se detiene.
  Los prompts de GPT, Kimi, Trinity y Muse no la traen.
- Un comando en primer plano espera a lo más 120 segundos, aunque el modelo pida más. Era el plazo por omisión de
  OpenCode y es el mismo de Reasonix (`bash_timeout_seconds`). El modelo ya no puede pedir 5 o 10 minutos. El esquema
  no declara un máximo, para que un modelo que pide más no reciba un error.
- Un plazo menor a 1.000 se lee como segundos: `timeout: 30` son 30 segundos, con el mismo tope de 120. Antes eran 30
  milisegundos y PowerShell no alcanzaba a partir. Vale en las llamadas directas del modelo, no en Code Mode ni en las
  automatizaciones. La descripción del parámetro lo dice.
- Al vencer el plazo, una búsqueda se detiene. En OpenCode pasaba al fondo, seguía recorriendo el disco y el modelo
  lanzaba otra al lado. Ahora el shell la detiene con su árbol de procesos, como hace Reasonix. El modelo recibe lo
  que alcanzó a encontrar y un aviso propio, que le pide acotarla a una carpeta o a menos profundidad, sin repetirla
  igual ni pasarla al fondo. Si la persona la detuvo, el aviso es el de siempre.
- Lo que no es búsqueda sigue como en OpenCode: al vencer pasa al fondo, termina y avisa. Un `npm ci`, un `git clone`
  o un `git rebase` detenidos a la mitad dejarían `node_modules` a medias, una carpeta a medio copiar o un
  `index.lock`.
- Una búsqueda tampoco se escapa al fondo. Con `background: true` se detiene igual a los 120 segundos, aunque el modelo
  pida más o no pida plazo. Si la persona la pasa al fondo, sola o con todo lo de la sesión, conserva su plazo y se
  detiene a la misma hora.
- Para saber si un comando es búsqueda se usa el lector de comandos que OpenCode usa en los permisos,
  `packages/core/src/shell/scan.ts`. Separa los tramos por `|`, `;`, `&&` y salto de línea, y respeta las comillas.
  Cada tramo tiene que ser una búsqueda o un listado de solo lectura:
  - en PowerShell, `Get-ChildItem` (`gci`, `ls`, `dir`), `Select-String` (`sls`), `Get-Content` (`gc`, `cat`,
    `type`), `Test-Path`, `Resolve-Path`, `Get-Item`, `Measure-Object`, `Where-Object`, `Select-Object`,
    `Sort-Object`, `Format-*` y `Out-String`
  - en Windows, `findstr`, `where` y `tree`
  - en Unix, `rg`, `grep`, `find`, `fd`, `locate`, `ls`, `du`, `wc`, `head`, `tail`, `cat`, `sort` y `uniq`
  - `cd` y sus pares, que solo cambian de carpeta

  Basta un tramo fuera de la lista, como `npm ci`, `git clone`, `Copy-Item`, `Remove-Item`, `python`, `Set-Content` u
  `Out-File`, para que no sea búsqueda. Lo mismo si escribe a un archivo con `>` o `>>`. Lo que cuenta como descarte
  depende del shell. En PowerShell son `$null` y `nul`. En bash y los demás, solo `/dev/null`: ahí `> nul` y
  `> '$null'` crean un archivo, y en PowerShell también `> '$null'`. Juntar la salida con `2>&1` no cuenta como
  escribir.

  En PowerShell tampoco es búsqueda un `=` fuera de comillas, como `$_.IsReadOnly = $true` o `$f = Get-Item x`, ni un
  `[` fuera de comillas, como `[IO.StreamWriter]'y'`. Lo que está dentro de un texto entre comillas o de un comentario
  no cuenta.

  Las opciones que escriben, ejecutan otro programa o siguen un archivo también la sacan:
  - `find -delete`, `-exec`, `-ok` y `-fprint`, y `fd -x`
  - `sort` con `o` en un grupo de opciones cortas, como `-o` o `-uof`, con cualquier abreviación de `--output` o con
    `--compress-program`, y `sort` de Windows con `/O`. En PowerShell, `sort` sin `.exe` es `Sort-Object` y no escribe.
  - `uniq` con dos archivos, contando `-` como archivo, como `uniq - salida`
  - `rg --pre`, `--pre-glob` y `--hostname-bin`
  - `tree -o`, `-R` y `-H`
  - `tail -f`, `-F` y `--follow`, y `Get-Content -Wait`: siguen un log de fondo y no deben morir a los 120 segundos

  En bash, una variable antes del comando también la saca, como `PATH=. ls` o `LD_PRELOAD=./x.so ls`, porque puede
  cambiar lo que corre. Solo pasan las que cambian cómo se imprime: `LC_*`, `LANG`, `LANGUAGE`, `TZ`, `TERM`,
  `COLUMNS`, `LINES`, `NO_COLOR` y `GREP_COLOR` o `GREP_COLORS`.

  Si la lectura falla, si el shell es `cmd.exe` o si algo no calza, el comando no es búsqueda y pasa al fondo. El
  nombre del shell se lee sin `.exe`, así que `pwsh.exe` en Linux también es PowerShell. La lista está en
  `packages/core/src/shell/search.ts`. `scan.ts` guarda el destino de cada redirección solo cuando se le pide con
  `{ redirects: true }`. Sin la opción, sus resultados son los de OpenCode.
- La descripción de la herramienta y la del parámetro `timeout` dicen qué pasa al vencer con una búsqueda y con lo
  demás. La del plazo ya no nombra un recorrido amplio del disco: dice que el plazo no hace aceptable una búsqueda
  amplia y pide una carpeta puntual con profundidad limitada. Mientras corre, la búsqueda sigue en el bloque de
  trabajos de la interfaz, y la persona puede detenerla o pasarla al fondo. Su plazo queda guardado en el daemon: si
  el servidor se reinicia o traspasa el daemon, el siguiente la detiene a la misma hora. Va en
  `packages/core/src/tool/plugin/shell.ts`.

Lo que no cubre:

- Tras un reinicio o traspaso del servicio, una búsqueda cortada puede llegar con el aviso anterior, el de OpenCode,
  que sugiere un plazo mayor.
- Si Windows no deja meter el proceso en un job, al detenerlo solo muere el proceso principal.
- Se clasifica el comando que escribió el modelo. Un plugin con el hook `shell.create.before` puede cambiarlo después,
  y el comando cambiado no se vuelve a clasificar.
- Con `experimental.full_codemode` encendido, todo va por Code Mode: un comando que vence pasa al fondo, sea búsqueda o
  no, y el plazo se lee en milisegundos.
- La regla de `NoClaude` es solo una instrucción: `read`, `glob` y `grep` no la bloquean.
- PowerShell fuera de Windows se lee como en Windows. Allí `sort` es el de GNU y escribe con `-o`, y `> nul` crea un
  archivo. Nadie del equipo usa pwsh en Linux.
- Code Mode y las automatizaciones siguen como en OpenCode. Un plugin con el hook `shell.create.before` puede fijar
  otro plazo, porque el tope se aplica antes.

Las pruebas del lector están en `packages/core/test/shell-search.test.ts`, que es nueva. Revisa búsquedas de
PowerShell y de Unix que sí lo son, como `Get-ChildItem C:\ -Recurse | Select-String x`. Revisa comandos que no lo
son, como `npm ci`, `git clone`, `dir > lista.txt` y `rg foo; rm -rf bar`. Revisa los que pasan por un comando de la
lista y escriben, ejecutan o siguen un archivo, como `$_.IsReadOnly = $true`, `sort -uof`, `uniq - salida`,
`rg --pre`, `ls > nul` en bash y `tail -f`. También separadores y redirecciones entre comillas, el nombre del shell
con `.exe` y lecturas que fallan. Las del prompt están en `session-system-prompt.test.ts`, `agent.test.ts` y
`plugin/optimize.test.ts`, donde `normal` y `pro` siguen con el prompt por omisión.

En `tool-shell.test.ts` hay pruebas nuevas. Una búsqueda directa se detiene con lo que encontró y el aviso nuevo. Una
búsqueda con `background: true` se detiene a los 120 segundos, pida lo que pida. Una búsqueda que la persona pasa al
fondo, sola o con todo lo de la sesión, se detiene igual a los 120 segundos. En Code Mode la misma búsqueda pasa al
fondo. `timeout: 30` son 30 segundos. Una búsqueda guarda su plazo para un reinicio. "caps a longer foreground timeout
at 120 seconds" revisa el tope con un comando que pasa al fondo y con una búsqueda que se detiene. Volvieron a la
llamada directa las de OpenCode que prueban el paso al fondo: "moves a foreground timeout to the background and
delivers its original process result once", "preserves a timeout-promoted command's eventual failure", "still cancels
a timeout-promoted shell through its existing job handle", "treats a foreground timeout of zero as the default
timeout" y "records which call waits on a daemon command, and keeps no timeout for a restart". Las tres primeras,
"returns the shell id and PID for a background command" y "updates and clears a running shell timeout" piden ahora
1.000 milisegundos donde pedían 10 o 50, porque bajo 1.000 el plazo son segundos. "backgrounds a foreground command
when the session is signaled" volvió a ser la de OpenCode y ya no es frágil: su plazo de 50 ahora son 50 segundos.
Las nuevas y las que volvieron a la llamada directa fallan sin el cambio.

`script/probar.sh` corre las de la herramienta y las del lector de OpenCode (`test/shell-scan`) solo en Linux. En
Windows el guion usa bash, las de la herramienta arman comandos de PowerShell y las del lector comparan contra un bash
real, y ahí fallan 142 por el entorno. Corridas desde PowerShell en Windows, de las 388 pruebas de los seis archivos
tocados o relacionados pasan 363 y se omiten 25. Las de reinicio y traspaso (`shell-restart.test.ts`,
`session-execution.test.ts`, `shell.test.ts` y `job.test.ts`) pasan 94 y se omite 1. Las del lector y los permisos de
OpenCode (`test/shell-scan`, `shell-parse*` y `permission.test.ts`) dan lo mismo con y sin el parche: de 3.560, pasan
2.286, se omiten 1.132 y fallan las mismas 142, todas de `shell-scan` por el entorno.

Una revisión independiente leyó las tres versiones anteriores. La primera pasaba todo comando al fondo, y sus
hallazgos quedaron corregidos: Explore no traía la regla, con 60 segundos los builds de 1 a 2 minutos pasaban al fondo,
y algunas frases chocaban si la carpeta de trabajo estaba dentro del perfil o de OneDrive. La segunda detenía todo
comando, también un `npm ci`, un `git clone` o un `git rebase`. La tercera rompía 14 pruebas del lector de OpenCode,
tomaba por búsqueda comandos que escriben o siguen un archivo, y una búsqueda que la persona pasaba al fondo perdía su
plazo. Ahora solo se detiene una búsqueda, y el lector queda como en OpenCode salvo que se le pida el destino de las
redirecciones.

## Actividad durante la ejecución

El modo compacto mantiene visible la herramienta actual aunque otras ya hayan terminado. Muestra la salida viva
del comando activo y hasta dos vistas breves: la herramienta actual y el último cambio reportado del grupo abierto.
Los argumentos parciales se identifican como «sin ejecutar»; las propuestas de edición y escritura, como «sin confirmar».
Los cambios reportados por las herramientas se muestran cuando llegan, sin esperar la respuesta final.
Las vistas de edición ocupan como máximo seis líneas de texto; el resumen permite desplegar el detalle completo.
En modo compacto el razonamiento permanece colapsado y las preferencias de detalle existentes se conservan.

El contador usa el inicio real de la ejecución y continúa entre herramientas y llamadas al modelo. Se restaura
al cambiar de sesión o reabrir una ejecución activa, y deja de actualizarse al finalizar, interrumpir o cerrar la vista.
Mientras aún no llega el inicio del servidor muestra `--:--`. En terminales estrechas se da prioridad al contador
y a «esc detener» sobre los atajos secundarios. No se muestran porcentajes ni avances estimados.

## Sugerencias de próximo mensaje

Se activan por omisión y se pueden desactivar en `/experiments`, «Sugerir próximo mensaje»,
o en la configuración de la terminal con `experimental.solucode-suggestions: false`.
Solo aparecen con el editor vacío después de una ejecución exitosa observada en esa terminal.
No se generan al abrir el historial, después de errores ni mientras hay un borrador.

Cada sugerencia hace una llamada breve adicional al modelo que respondió, sin herramientas.
Envía solo texto del último intercambio, acotado a 3.000 caracteres de entrada y 5.000 de respuesta,
y solicita hasta 1.024 tokens de salida (128 hasta `.17`, ver Modelo Liviano). Puede decidir que no hay nada que sugerir.
Una sugerencia que llega cortada por ese tope no se muestra.
El consumo se registra en el router; el contador de la conversación de OpenCode no suma estas
generaciones auxiliares. La solicitud incluye la sesión y `x-solucode-purpose: prompt-suggestion`,
además de una instrucción de sistema que identifica la llamada automática. No agrega mensajes al historial.

## Instalar

En PowerShell, con la llave que entrega el router:

```powershell
irm https://router.conversus.digital/instalar.ps1 | iex
```

## Cómo se arma

- `VERSION` es la versión de OpenCode de la que parte SOLUCODE.
- `REVISION` es la revisión SOLUCODE. Las compilaciones manuales la usan; los releases usan el tag completo, también dentro del ejecutable y del servicio. El tag de un release tiene que ser `v<VERSION>-solucode.<REVISION>`: `script/plan.sh` rechaza cualquier otro, porque el tag decide qué OpenCode se compila y `VERSION`, sobre cuál se probaron los parches.
- `parches/serie` lista los parches en el orden en que se aplican. Es la única lista: un parche nuevo se anota ahí.
- `script/aplicar.sh <versión> <carpeta>` trae OpenCode en esa versión y aplica la serie con `git apply` estricto. Usa una carpeta nueva: el guion no borra destinos existentes. Si un parche no calza, falla y dice cuál. Solo el primero, `solucode.patch`, tiene respaldo: `parches/marca.py` hace los mismos cambios buscando los textos.
- `inventario.txt` es la superficie de la versión publicada: comandos y sus opciones, rutas del servicio, migraciones de la base, herramientas, flags, variables de entorno y destinos de red. Va por archivos y por declaración, porque una ruta nueva en un grupo que ya existía no cambia ningún nombre de archivo. Lo escribe `script/inventario.sh`, y `verificar.yml` falla si cambió sin regenerarlo. La diferencia queda en el PR, a la vista de quien revisa.
- `script/probar.sh`, desde el clon con sus dependencias, regenera el cliente y prueba lógica, terminal, generación y tipos. Corre todos los grupos aunque uno falle y al final dice cuáles fallaron. `verificar.yml` lo hace en Linux y Windows; Linux ejecuta también `bun run check`.
- `script/humo.mjs` es la prueba de humo: corre de verdad el `solucode.exe` de un ZIP, en Windows, sin dependencias y sin salir a internet. Cada instalación de prueba vive en una carpeta temporal propia (perfil, AppData, ProgramData, base y puerto del servicio), así que no toca el SOLUCODE del equipo. Revisa, en orden:
  - el ZIP con las reglas del actualizador (la huella y tres archivos planos) y `--version` dentro de su plazo;
  - el servicio: dice su versión, pide contraseña y no atiende a un navegador;
  - el ejecutable instalado en `%LOCALAPPDATA%\solucode`, como lo deja el instalador: solo desde esa ruta se sabe instalado y hace lo que hace en cada equipo (toma un candado antes de conectarse al servicio, y el servicio conserva un enlace a su imagen). Lo que sigue corre desde ahí;
  - con la configuración que deja el instalador del router, `models` lista solo los tres modelos del router;
  - una consulta completa contra un router falso: llega con el `User-Agent` `opencode/<canal>/<versión>/cli` y con la llave, que es lo que el router lee, y la respuesta sale por la terminal;
  - la herramienta de comandos: el modelo falso pide un comando y recibe su salida;
  - la actualización desde el release anterior: con el servicio anterior abierto, el ejecutable instalado se cambia como lo cambia el actualizador y la terminal nueva habla con ese servicio, que es lo que le pasa a quien se actualiza con otra terminal abierta. Después el servicio nuevo abre la base que dejó el anterior, con sus sesiones.

  A mano: `node script/humo.mjs --zip <zip> --version <versión> [--anterior <zip del release anterior>]`. El entorno de la prueba pasa solo las variables del sistema: OpenCode toma por proveedor cualquier llave que encuentre en el entorno.

  Con `--repartida` es otra corrida, de un solo paso, para después de promover la versión en el router: instala el release anterior en una carpeta propia y le pide `upgrade`. Ese ejecutable lee el manifiesto de producción, baja el ZIP, valida su huella y se reemplaza, que es lo que le pasa a cada equipo. Es la única corrida que sale a internet, y no usa llave: `node script/humo.mjs --repartida --anterior <zip del release anterior> --version <versión> [--sha256 <huella>]`.
- `.github/workflows/humo.yml` la corre en `windows-latest`: con el ZIP de una corrida de `compilar`, contra un release ya publicado (`gh workflow run humo -f tag=v<versión>-solucode.<n>`) y en los PR que cambian la prueba. Usa la configuración que entrega hoy `instalar.ps1` en producción y avisa si `script/humo/opencode.jsonc`, su copia, quedó atrás. Con `-f repartida=true` corre solo el paso de `--repartida`, desde el release anterior al del tag.
- `.github/workflows/compilar.yml` compila igual que el `build-cli` de OpenCode, en tres trabajos: compilar (Linux) arma el ZIP, humo (Windows) lo prueba y publicar lo sube. Nada se publica sin la prueba de humo.
  - con un tag `v<versión>-solucode.<n>` publica el release con `solucode-windows-x64.zip`;
  - a mano compila y prueba sin publicar, y muestra las notas que publicaría;
  - cada lunes revisa si hay una versión nueva de OpenCode y arma el informe de `script/impacto.sh`. Si los parches aplican, compila y pasa la prueba de humo, publica el prerelease de prueba `v<nueva>-solucode.0`; si no, abre un issue con el informe;
  - a mano con `-f ensayo=true` hace lo del lunes contra la última versión de OpenCode, aunque no sea nueva, sin publicar ni abrir issues.
- `script/notas.sh` arma los textos del release, del prerelease y del issue.

Los parches, en orden:

| Parche | Qué trae |
|---|---|
| `solucode` | La marca: el comando `solucode`, el logo, el título de la ventana y `--version`. |
| `sugerencias` | La sugerencia del próximo mensaje. |
| `autoactualizacion` | El cliente de actualizaciones y sus pruebas de Windows. |
| `sigma` | El emblema de marca para la terminal. Su paleta fija pertenece al dibujo; el nombre y la leyenda conservan los colores del tema. |
| `actividad` | Las vistas parciales de herramientas, su estado actual y el contador de ejecución. |
| `carpeta-personal` | El aviso cuando la carpeta de trabajo es la carpeta personal. |
| `actualizacion-obligatoria` | La actualización aprobada por el router pasa a ser obligatoria. |
| `saludo` | El saludo de la pantalla de inicio. |
| `actualizacion-reintento` | El reemplazo espera al antivirus. |
| `solo-terminal` | Cierra la versión web y los editores, y suma la marca del router. |
| `renovar-servicio` | El ayudante de las terminales no impide renovar el servicio. |
| `permisos-y-skills` | Los permisos que preguntan, `/yolo` y las skills del repo. |
| `texto-fijo` | La lectura estable. |
| `consejos` | Los consejos del panel lateral. |
| `busquedas` | Las búsquedas acotadas y el tope de 120 segundos. |
| `liviano` | Modelo Liviano. |
| `cache` | La caché por orden. |
| `cupo` | El cupo diario junto al nombre del modelo. |
| `sin-basado-en` | Quita «basado en OpenCode» del logo, del cierre, de la descripción del comando y de `--version`. Va al final; la atribución de la licencia sigue en `LICENSE` y `NOTICE`. |

## Pasar a una versión nueva de OpenCode

El 04-12-2026 el paso de 2.4.2 a 2.4.4 tomó cuatro rondas de CI. De los 19 parches, 7 chocaron con cambios de OpenCode, y OpenCode trajo rutas y un comando nuevos en archivos que ningún parche tocaba. Los pasos de abajo salen de ahí.

1. **Mira el informe antes de empezar.** `bash script/impacto.sh <VERSION> <nueva>` tarda segundos y no cambia nada. Dice qué parches se adaptan solos, cuáles chocan y en qué archivos, qué archivos sensibles cambiaron (permisos, policies, texto de sistema, servicio, migraciones) y qué superficie agregó o quitó OpenCode. Los archivos sensibles se leen aunque ningún parche los toque: en 2.4.4 cambiaron así los permisos, las policies y 67 migraciones. La revisión de los lunes deja el informe en el issue o en las notas del prerelease.
2. **Pasa la serie como commits.** En una carpeta nueva y vacía, fuera del repo (dentro, solo `upstream/` está ignorada, y es la que usa `aplicar.sh`):

   ```bash
   bash script/serie.sh importar <VERSION> <carpeta>   # un commit por parche, sobre la versión actual
   bash script/serie.sh rebasar <nueva> <carpeta>      # git se detiene solo en los conflictos de verdad
   ```

   Cada conflicto muestra el lado de SOLUCODE, el original y el de OpenCode. Se resuelve, `git add`, `git rebase --continue`. Los commits son locales: la carpeta no puede subir nada a OpenCode.
3. **Prueba en la carpeta antes de subir.** Con las dependencias instaladas (`bun install --frozen-lockfile`, con el Bun que fija el `package.json` de OpenCode), `bash ../script/probar.sh` corre todo y lista lo que falló. Las pruebas del lector y de la herramienta de comandos solo corren en Linux: se corren en WSL, o las muestra el CI. Un parche ya adaptado también puede fallar aquí, porque OpenCode pudo cambiar el comportamiento y no solo las líneas: en 2.4.4, con `busquedas` ya resuelto, una prueba suya seguía suponiendo el plazo de Code Mode, que OpenCode quitó.
4. **Los arreglos van al parche que corresponde.** Un commit `fixup! <parche>.patch` por arreglo, y al final `GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash v<nueva>`.
5. **Exporta y regenera.**

   ```bash
   bash script/serie.sh exportar <carpeta>                # reescribe parches/ y comprueba la ida y vuelta
   bash script/inventario.sh <carpeta> > inventario.txt   # la superficie de la versión nueva
   ```

   Mira cada línea de `git diff inventario.txt`: un comando, una opción, una ruta, una migración, un flag, una variable o un destino de red nuevo pide decidir si SOLUCODE lo quiere, lo cierra o le da lo mismo. La decisión va en el PR. Sube `VERSION`, deja `REVISION` en 1 y corrige la versión que nombra el comienzo de este README.
6. **Un push con todo, y el CI completo.** `gh workflow run verificar --ref <rama>` y `gh workflow run compilar --ref <rama>`: compila sin publicar y corre la prueba de humo del ejecutable en Windows, con la actualización desde el release anterior. El resumen de la corrida trae su tabla. Si una corrida falla, se lee su log completo y los arreglos suben juntos en el push siguiente, no uno por hallazgo.
7. **Integra y publica.** PR, merge y el tag `v<nueva>-solucode.1` sobre `main`. Si el tag no corresponde a `VERSION` y `REVISION`, o si el ejecutable no pasa la prueba de humo, `compilar.yml` falla sin publicar.
8. **Antes de repartirla, mira lo que la prueba de humo no ve.** Sobre ese mismo ZIP ya quedó comprobado `--version`, los modelos con la configuración del instalador, una consulta con herramienta, el `User-Agent` y la actualización desde el release anterior. Falta lo que pide el router de verdad y una persona mirando. En un equipo, con las terminales de SOLUCODE cerradas y el `solucode.exe` del ZIP copiado sobre `%LOCALAPPDATA%\solucode\solucode.exe` (el actualizador no lo devuelve a la versión anterior: solo acepta versiones mayores):
   - la terminal abre en un proyecto, con su saludo, sus consejos y el cupo;
   - los tres modelos responden contra el router real, y uno usa una herramienta.

   Ese equipo es el único ensayo posible: después del paso 9 la recibe todo el equipo.
9. **Repártela.** En conversusgo, `versionSolucode` y `sha256Solucode` en `apps/router/actualizacion.go`, con la huella de `SHA256SUMS`. Desde que se despliega, cada terminal abierta la baja sola en diez minutos, y no hay vuelta atrás a la versión anterior de OpenCode: el canal solo acepta versiones mayores.
10. **Comprueba que llega.** Con el cambio ya desplegado, `gh workflow run humo -f tag=v<nueva>-solucode.1 -f repartida=true`: el release anterior, instalado en una carpeta propia, tiene que actualizarse solo con el manifiesto y la descarga de producción. Si la versión o la huella quedaron mal copiadas en el paso 9, ninguna terminal puede actualizarse, y esto lo muestra en un minuto. Se arregla con otro despliegue del router, no con otro release.

El exe no está firmado con Authenticode: el de OpenCode lo firma OpenCode, y esta compilación no tiene su certificado.

## Actualización aprobada por el router

El cliente instalado en `%LOCALAPPDATA%\solucode\solucode.exe` consulta al abrir la TUI y cada diez minutos
`https://router.conversus.digital/solucode/actualizacion.json`. Solo acepta `{version, url, sha256}` para
un ZIP del release exacto de `vsaldana/solucode`, con una versión completa mayor que la instalada.
Comprueba el SHA256, los tres archivos esperados, su integridad y la versión interna del ejecutable.
Nunca ejecuta el instalador ni descarga una actualización de OpenCode original.

El reemplazo conserva la imagen de los procesos abiertos; si Windows exige renombrarla antes de promover
el candidato, restaura la anterior si la promoción falla.
La sesión actual continúa. Al reabrir se renueva el servicio solamente si no hay otros clientes, sesiones
ni trabajos en curso. Si hay actividad o no se puede comprobar su estado, se conserva el servicio anterior
y se avisa. Los errores de red, descarga o permisos dejan la versión anterior disponible y se reintentan.
El cierre de la TUI cancela una descarga en curso; la próxima apertura vuelve a comprobarla.

Desde `.7` la actualización es obligatoria. Ni la política `update` (`disable` o `notify`, en la
configuración del usuario o en `%ProgramData%\opencode\opencode.jsonc`) ni `OPENCODE_DISABLE_AUTOUPDATE`
la apagan o la dejan en aviso. Hasta `.6` sí lo hacían, y el instalador anterior al 27-11-2026 dejaba
`OPENCODE_DISABLE_AUTOUPDATE` en el usuario. Una terminal abierta antes de reinstalar conserva esa variable.
La comprobación corre solo con la TUI abierta y solo en el ejecutable instalado: una copia en otra carpeta,
o un uso sin TUI, no se actualiza sola.
Desde `.13` el ayudante de las terminales persistentes (`opencode-pty.exe`) no cuenta como otro cliente
(`parches/renovar-servicio.patch`). Hasta `.12` sí contaba: el servicio lo deja corriendo, y con él vivo el servicio
anterior no se renovaba al reabrir. La ventana quedaba en la versión nueva y las consultas seguían saliendo con la
anterior (02-12-2026). Al renovar, el servicio anterior le entrega las terminales al nuevo. Si esa entrega falla, OpenCode
las cierra.
Para pasar desde `.2` o anteriores hay que ejecutar el instalador de producción una vez, porque esas
versiones deshabilitaban la autoactualización. El router publica una versión solamente después de aprobar
su release y hash. Las respuestas antiguas del manifiesto nunca provocan un downgrade.

Desde `.9` el reemplazo espera al antivirus. El 30-11-2026 un desarrollador corrió `solucode upgrade` de `.3`
a `.7` y Windows respondió EBUSY: otro programa tenía abierto el ejecutable recién bajado, que el actualizador
acababa de ejecutar para leer su versión. Hasta `.8` el actualizador se rinde al primer rechazo, restaura la
versión anterior y el error de la carpeta temporal tapa al primero. Desde `.9` reintenta por un minuto, desde
100 ms y hasta 2 s entre intentos, y cada intento deja todo como estaba si falla. Borrar la carpeta temporal
ya no hace fallar la actualización: si Windows no la deja borrar, la barre el intento siguiente.
La corrección viaja dentro de `.9`. Quien esté en `.8` o antes actualiza con el código anterior, y si ese
intento falla igual, el instalador de producción reemplaza el programa sin ese paso.
