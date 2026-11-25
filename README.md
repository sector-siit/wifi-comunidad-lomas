# WiFi Comunidad - Portal Cautivo

Portal cautivo para la red WiFi comunitaria del Municipio de Lomas de Zamora.

Cuando un usuario se conecta a la red WiFi, el **controller UniFi** lo redirige a este portal. Allí completa un formulario de registro y, al enviarlo, el sistema guarda los datos en MariaDB y autoriza su dispositivo llamando a la API del controller UniFi.

---

## Arquitectura

```
Usuario → [WiFi] → Controller UniFi → Redirect → /guest/s/{sitioid}?params
                                                         ↓
                                      Validar contexto (sitio y MAC del cliente)
                                        └── inválido → pantalla "Volvé a conectarte"
                                                         ↓
                                      Consultar estado de UniFi (sin caché)
                                        └── falla → pantalla "Servicio no disponible"
                                                         ↓
                                               Formulario de registro
                                                         ↓
                                               Server Action (register.ts)
                                                        1. Valida contexto y datos (Zod)
                                                        2. Consulta el estado de UniFi
                                                        3. Guarda en MariaDB (si falla, no autoriza)
                                                        4. Autoriza la MAC en UniFi
                                                        5. Marca el registro como autorizado
                                                                 ↓
                                      Confirmación en la misma página (sin redirección)
```

Si el paso 5 falla, el dispositivo ya está autorizado: se muestra la confirmación y se registra la inconsistencia en el log.

---

## Flujo de redirección de UniFi

Cuando un usuario se conecta al WiFi, el controller UniFi redirige al portal con esta URL:

```
GET /guest/s/{sitioid}?ap={apMac}&id={deviceMac}&t={timestamp}&url={redirectUrl}&ssid={ssid}
```

### Parámetros del redirect

| Parámetro | Ubicación | Descripción | Ejemplo |
|-----------|-----------|-------------|---------|
| `sitioid` | Path | ID del sitio en el controller UniFi | `ofvq74xp` |
| `ap` | Query | MAC del access point WiFi | `f4:e2:c6:23:5a:3c` |
| `id` | Query | MAC del dispositivo del usuario | `d2:5e:22:c7:52:d3` |
| `t` | Query | Timestamp Unix del redirect | `1776968986` |
| `url` | Query | URL original que intentaba acceder (encodeada) | `http://connectivitycheck.gstatic.com/generate_204` |
| `ssid` | Query | Nombre de la red WiFi | `Comunidad+WiFi` |

Estos parámetros se inyectan como campos ocultos en el formulario y se envían junto con los datos del usuario en el Server Action.

La `url` original solo se conserva en la base de datos (columna `redirectUrl`): el portal no redirige al usuario hacia ella.

### Validación del contexto

Se valida al ingresar y otra vez en la server action.

| Dato | Obligatorio | Regla |
|------|-------------|-------|
| `sitioid` | Sí | 1 a 64 caracteres: letras, números, `_` o `-` |
| `id` | Sí | MAC (`aa:bb:cc:dd:ee:ff`, `AA-BB-CC-DD-EE-FF`, `aabb.ccdd.eeff` o `aabbccddeeff`); se normaliza a `aa:bb:cc:dd:ee:ff` |
| `ap` | No | MAC normalizada; si no es válida se descarta |
| `t` | No | Hasta 18 dígitos; si no cumple se descarta |
| `url` | No | Se recorta a 191 caracteres; si falta, `/` |
| `ssid` | No | Se recorta a 100 caracteres; si falta, `Comunidad WiFi` |

Sin un sitio y una MAC válidos se pide reconectarse y no se llama a UniFi.

---

## API de autorización UniFi

### Endpoint

```
POST {UNIFI_API_URL}
Content-Type: application/json
```

### Autorizar dispositivo

```bash
curl -X POST http://172.16.0.74:88 \
  -H "Content-Type: application/json" \
  -d '{
    "auth": {
      "sitioid": "ofvq74xp",
      "macid": "d2:5e:22:c7:52:d3",
      "tiempo": "60"
    }
  }'
```

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `auth.sitioid` | string | ID del sitio UniFi (del path param) |
| `auth.macid` | string | MAC del dispositivo a autorizar (del query param `id`) |
| `auth.tiempo` | string | Duración de la sesión en minutos (`UNIFI_AUTH_DURATION`, default 60) |

La autorización se considera exitosa solo si `meta.rc` es `ok` **y** `data` incluye la MAC solicitada (comparadas normalizadas). El `site_id` de la respuesta es un identificador distinto de `sitioid` y no se compara.

Cada llamada tiene un timeout (`UNIFI_TIMEOUT_MS`, 5 s por defecto). Las respuestas se validan con Zod y el log distingue: `config`, `timeout`, `network`, `http`, `invalid_json`, `invalid_shape`, `rc` y `mac_mismatch`. El usuario nunca ve `meta.msg` ni detalles internos.

#### Respuesta exitosa

```json
{
  "meta": { "rc": "ok" },
  "data": [
    {
      "authorized_by": "api",
      "start": 1777410278,
      "site_id": "69ea3d8a9192e036e1ffc04f",
      "end": 1777413941,
      "_id": "69f120e69192e036e1ffc2c1",
      "mac": "d2:5e:22:c7:52:d3"
    }
  ]
}
```

#### Respuesta con error

```json
{
  "meta": { "rc": "error", "msg": "api.err.NoSiteContext" },
  "data": []
}
```

```json
{
  "meta": { "rc": "error", "msg": "api.err.Invalid", "httpcode": 400 },
  "data": []
}
```

### Verificar estado del sistema

```bash
curl -X POST http://172.16.0.74:88 \
  -H "Content-Type: application/json" \
  -d '{ "status": "" }'
```

#### Respuesta exitosa

```json
{ "meta": { "rc": "ok" }, "data": [] }
```

#### Respuesta con error

```json
{ "meta": { "rc": "error", "msg": "api.err.Invalid", "httpcode": 400 }, "data": [] }
```

---

## Mock API para desarrollo local

El proyecto incluye una API mock en `POST /api/unifi-auth` que simula el controller UniFi. Está **deshabilitada por defecto** (responde `404`) en todos los ambientes. Para usarla en desarrollo local hay que habilitarla y apuntar el portal a ella:

```
ENABLE_UNIFI_MOCK="true"
UNIFI_API_URL="http://localhost:3000/api/unifi-auth"
```

> El mock autoriza cualquier dispositivo y no requiere autenticación. No definir `ENABLE_UNIFI_MOCK` en HML ni en Producción. La condición no depende de `NODE_ENV`: solo el valor exacto `"true"` lo habilita y se lee en cada request.

Soporta los mismos endpoints que la API real:

### Autorizar dispositivo (mock)

```bash
curl -X POST http://localhost:3000/api/unifi-auth \
  -H "Content-Type: application/json" \
  -d '{"auth":{"sitioid":"ofvq74xp","macid":"d2:5e:22:c7:52:d3","tiempo":"60"}}'
```

**Respuesta:**
```json
{
  "meta": { "rc": "ok" },
  "data": [{
    "authorized_by": "api",
    "start": 1747420800,
    "site_id": "mock_site_ofvq74xp",
    "end": 1747424400,
    "_id": "mock_1747420800123",
    "mac": "d2:5e:22:c7:52:d3"
  }]
}
```

### Verificar estado (mock)

```bash
curl -X POST http://localhost:3000/api/unifi-auth \
  -H "Content-Type: application/json" \
  -d '{"status":""}'
```

**Respuesta:**
```json
{ "meta": { "rc": "ok" }, "data": [] }
```

### Escenarios

Se eligen por separado con `UNIFI_MOCK_STATUS_SCENARIO` (consulta de estado) y `UNIFI_MOCK_AUTH_SCENARIO` (autorización). Como cualquier variable de entorno, requieren reiniciar el servidor.

| Valor | Respuesta |
|-------|-----------|
| `ok` (default) | Éxito |
| `rc_error` | HTTP 200 con `meta.rc = error` |
| `http_400` | HTTP 400 con el cuerpo de error del controlador |
| `http_500` | HTTP 500 sin JSON |
| `timeout` | Demora `UNIFI_MOCK_DELAY_MS` (10000) antes de responder |
| `not_json` | HTTP 200 con HTML |
| `empty_data` | `rc = ok` con `data` vacío (solo afecta a la autorización) |
| `other_mac` | `rc = ok` con otra MAC (solo afecta a la autorización) |

### Errores simulados

Si se omite `sitioid` o `macid` en el payload `auth`, responde con error:

```json
{ "meta": { "rc": "error", "msg": "api.err.Invalid" }, "data": [] }
```

---

## Variables de entorno

| Variable | Obligatorio | Default | Descripción |
|----------|-------------|---------|-------------|
| `DATABASE_URL` | Sí | - | Connection string de MariaDB/MySQL |
| `UNIFI_API_URL` | Sí | - | URL http(s) del controller UniFi o del mock local. Sin ella el portal muestra indisponibilidad |
| `UNIFI_AUTH_DURATION` | No | `60` | Minutos de acceso (entero positivo). Un valor no válido deja el portal indisponible |
| `UNIFI_TIMEOUT_MS` | No | `5000` | Timeout de cada llamada a UniFi, en milisegundos |
| `ENABLE_UNIFI_MOCK` | No | - (deshabilitado) | Con `"true"` habilita el mock `/api/unifi-auth`. Solo desarrollo local |
| `UNIFI_MOCK_STATUS_SCENARIO`, `UNIFI_MOCK_AUTH_SCENARIO`, `UNIFI_MOCK_DELAY_MS` | No | `ok`, `ok`, `10000` | Escenarios del mock |

### Archivos .env

| Archivo | Uso |
|---------|-----|
| `.env` | Producción / desarrollo real (con DB y UniFi real) |
| `.env.development` | Desarrollo local (con mock API, DB real) |

Next.js carga automáticamente `.env`, `.env.development` y `.env.local` (en ese orden de precedencia).

---

## Publicación con Jenkins

`Jenkinsfile.unified` usa `siitPipeline`, de [`sector-siit/jenkins-shared-lib`](https://github.com/sector-siit/jenkins-shared-lib) (registrada en Jenkins como `jenkins-shared-lib`). Construye la imagen y la publica en `desarrollosiit/portalcautivo` con un tag fijo (`qa-b<build>-<fecha>-<commit>`), el tag `qa` y una copia de la anterior en `qa-previous`. La librería no despliega.

Por ahora solo publica QA. Para volver atrás, usar el parámetro `ROLLBACK_TAG` (por ejemplo `qa-previous`).

La credencial `WIFI_ENV_QA` (tipo *Secret file*) contiene el `.env` del ambiente:

```
DATABASE_URL="mysql://USUARIO_APP:CLAVE_CODIFICADA@host:3306/base"
UNIFI_API_URL="http://172.16.0.74:88"
UNIFI_AUTH_DURATION="60"
```

- No incluir claves que empiecen con `DOCKER_`, `JENKINS_`, `BUILD_`, `JOB_` o `GIT_`: la librería las rechaza.
- `ci/write-env.sh` genera `.env.production` antes del build y corta si falta una variable obligatoria o el formato de `DATABASE_URL` no sirve. La clave no se pasa por `--build-arg` ni se imprime, **pero queda dentro de la imagen**: quien pueda descargarla puede leerla.
- Una variable definida por el servidor al arrancar el contenedor tiene prioridad sobre el archivo.
- `ENABLE_UNIFI_MOCK="true"` solo se acepta en QA y deja el portal sin hablar con el UniFi real.
- Las pruebas se ejecutan dentro del `docker build`: si fallan, no se publica.
- La base no se migra desde el pipeline: ver `pnpm db:deploy`.

---

## Base de datos

### Modelo

Se usa **Prisma ORM** sobre MariaDB. La tabla se llama `WifiComunidad-Registro`:

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | `INT AUTO_INCREMENT` | ID único |
| `nombre` | `VARCHAR(191)` | Nombre del usuario |
| `apellido` | `VARCHAR(191)` | Apellido del usuario |
| `documento` | `VARCHAR(191)` | Nro de documento |
| `celular` | `VARCHAR(191)` | Nro de celular |
| `email` | `VARCHAR(191) NULL` | Email (opcional) |
| `sitioid` | `VARCHAR(191)` | ID del sitio UniFi |
| `apMac` | `VARCHAR(191)` | MAC del access point |
| `deviceMac` | `VARCHAR(191)` | MAC del dispositivo |
| `ssid` | `VARCHAR(191)` | Nombre de la red |
| `redirectUrl` | `VARCHAR(191) DEFAULT '/'` | URL de redirección |
| `unifiTimestamp` | `BIGINT NULL` | Timestamp del redirect |
| `authorized` | `BOOLEAN DEFAULT false` | Si fue autorizado en UniFi |
| `tiempo` | `INT DEFAULT 60` | Minutos de sesión asignados |
| `createdAt` | `DATETIME(3)` | Fecha de registro |

**Índices:** `documento`, `deviceMac`, `sitioid`

### Schema Prisma

El modelo se define en `prisma/schema.prisma`. La tabla se crea y se actualiza con las migraciones de `prisma/migrations`.

La app usa una base propia con dos usuarios, sin acceso a otras bases:

| Usuario | Para qué | Permisos | Variable |
|---------|----------|----------|----------|
| de la app | La aplicación | `SELECT`, `INSERT`, `UPDATE` | `DATABASE_URL` |
| de migraciones | Migraciones | Además `DELETE`, `CREATE`, `ALTER`, `INDEX`, `DROP`, `REFERENCES` | `MIGRATE_DATABASE_URL` |

Las URL tienen el formato `mysql://usuario:clave@host:3306/base`, con los caracteres especiales de la clave codificados (`@` → `%40`).

#### Cambiar el esquema

```bash
pnpm db:local:up                      # MariaDB local con Docker (puerto 33306)
pnpm db:migrate --name mi_cambio      # crea y aplica la migración en local
pnpm db:status                        # revisa qué falta en la base compartida
pnpm db:deploy                        # aplica las migraciones pendientes
```

- `db:migrate`, `db:push` y `db:studio` usan **siempre la base local** (`prisma.local.config.ts`).
- En bases compartidas (desarrollo, HML, producción) usar **solo** `db:deploy`, que toma `MIGRATE_DATABASE_URL` del entorno o de `.env.migrate.local`.
- No ejecutar `prisma migrate dev`, `migrate reset` ni `db push` contra una base compartida: pueden borrar datos.
- Antes del primer `db:deploy` en un ambiente que ya tenga la tabla, hay que revisar su estructura y registrar con `prisma migrate resolve --applied` solo las migraciones que ya contiene.

---

## Rutas del sitio

| Ruta | Tipo | Descripción |
|------|------|-------------|
| `/` | Static | Sin contexto: pide reconectarse a la red |
| `/guest/s/[sitioid]` | Server Component dinámico + Client Form | Estado de UniFi, formulario, términos en modal y confirmación |
| `/terminos-y-condiciones` | Static | Términos y condiciones del servicio |
| `/api/unifi-auth` | POST (mock) | Mock de la API de autorización UniFi (404 salvo `ENABLE_UNIFI_MOCK="true"`) |

---

## URLs de prueba local

Completa (simulando redirect de UniFi):

```
http://localhost:3000/guest/s/ofvq74xp?ap=f4:e2:c6:23:5a:3c&id=d2:5e:22:c7:52:d3&t=1776968986&url=http%3A%2F%2Fconnectivitycheck.gstatic.com%2Fgenerate_204&ssid=Comunidad+WiFi
```

Sin `id` se muestra la pantalla de reconexión. Lo mínimo para ver el formulario:

```
http://localhost:3000/guest/s/demo?id=d2:5e:22:c7:52:d3
```

---

## Formulario de registro

Campos:

- **Nombre** (requerido)
- **Apellido** (requerido)
- **Documento** (requerido)
- **Celular** (requerido)
- **Correo electrónico** (opcional)
- **Acepto Términos y Condiciones** (checkbox, requerido; el texto se abre en un modal sin perder lo cargado)
- **Conectarse** (botón de submit)

---

## Setup

Requisitos: **Node.js 26** (LTS) y **pnpm 12.23.0** (la versión fijada en `packageManager`). Node 26 ya no incluye corepack:

```bash
npm install -g pnpm@12.23.0
```

```bash
# 1. Instalar dependencias
pnpm install

# 2. Configurar las variables
cp .env.example .env.local
# Editar DATABASE_URL, UNIFI_API_URL

# 3. Generar el cliente de Prisma
pnpm exec prisma generate
# Para usar la base local: pnpm db:local:up && pnpm db:migrate

# 4. Iniciar servidor de desarrollo
pnpm run dev
```

### Para desarrollo con mock API

```bash
# En .env, habilitar el mock y apuntar a él:
ENABLE_UNIFI_MOCK="true"
UNIFI_API_URL="http://localhost:3000/api/unifi-auth"

# Iniciar servidor
pnpm run dev
```

---

## Scripts

| Comando | Descripción |
|---------|------------|
| `pnpm run dev` | Servidor de desarrollo |
| `pnpm run build` | Build de producción |
| `pnpm run start` | Servidor de producción |
| `pnpm run lint` | ESLint |
| `pnpm test` | Tests (Vitest) |
| `pnpm run db:local:up` / `db:local:down` | Levantar o detener la base local |
| `pnpm run db:migrate` | Crear migración (base local) |
| `pnpm run db:push` | Push del schema sin migración (base local) |
| `pnpm run db:studio` | Abrir Prisma Studio (base local) |
| `pnpm run db:status` / `db:deploy` | Ver o aplicar migraciones en la base compartida |
| `pnpm run db:generate` | Regenerar Prisma Client |

---

## Estructura del proyecto

```
src/
├── app/
│   ├── layout.tsx                    # Layout raíz
│   ├── globals.css                   # Estilos globales + Tailwind
│   ├── page.tsx                      # Pantalla de reconexión
│   ├── not-found.tsx                 # Rutas desconocidas: reconexión
│   ├── guest/s/[sitioid]/
│   │   ├── page.tsx                  # Valida contexto y consulta el estado
│   │   ├── loading.tsx               # Estado de carga
│   │   └── register-form.tsx         # Client component (formulario y resultado)
│   ├── terminos-y-condiciones/page.tsx  # Términos y condiciones
│   └── api/unifi-auth/route.ts       # Mock de API UniFi
├── actions/
│   └── register.ts                   # Server Action: validar, estado, guardar, autorizar
├── components/
│   ├── confirmation-screen.tsx       # Confirmación de acceso
│   ├── status-screens.tsx            # Reconexión, indisponibilidad y carga
│   ├── screen-layout.tsx             # Encabezado + contenido + pie
│   ├── terms-content.tsx             # Texto de términos (página y modal)
│   ├── terms-modal.tsx               # Modal de términos
│   ├── header.tsx
│   └── footer.tsx
└── lib/
    ├── safe-return-path.ts           # Validación del sitio y del enlace "Atrás"
    ├── portal-context.ts             # Validación y normalización del contexto
    ├── messages.ts                   # Textos de avisos y pantallas de estado
    ├── log.ts                        # Registro de operaciones sin datos personales
    ├── db.ts                         # Prisma Client singleton
    ├── unifi.ts                      # Cliente UniFi (solo servidor)
    └── validations.ts                # Schema Zod del formulario + estado de la action
prisma/
├── schema.prisma                     # Modelo de datos
├── migrations/
│   ├── migration_lock.toml
│   ├── 20260610000001_add_wifi_registro/migration.sql
│   ├── 20261125000000_add_tipo_documento/migration.sql
│   └── 20261125000001_alinear_authorized/migration.sql
└── create-table.sql                  # SQL directo (alternativa)
```

---

## Tecnologías

- **Node.js 26** + **pnpm 12**
- **Next.js 16** (App Router, Server Actions)
- **React 19** (useActionState)
- **TypeScript**
- **Tailwind CSS 4**
- **Prisma 7** (ORM)
- **MariaDB / MySQL**
- **Zod 4** (validación)