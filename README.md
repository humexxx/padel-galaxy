# Padel Galaxy

App web para organizar pozos de pádel y llevar la agenda de clases. Se usa desde el celular, la tablet o la computadora, y se puede instalar como app.

**En vivo:** https://padel-galaxy-1c7a2.web.app

## Qué hace

- **Pozos americanos**: cada uno se anota solo y la pareja cambia en cada ronda.
- **Pozos por parejas**: las parejas quedan fijas y juegan contra las demás.
- **Ronda final opcional**: por parejas, 1.º contra 2.º por el título, 3.º contra 4.º, y así. En americano, los cuatro primeros juegan juntos, después los cuatro siguientes.
- **Pozo en vivo**: calentamiento, reloj por ronda con alarma y carga de resultados desde varios teléfonos a la vez.
- **Podio y tabla** al terminar, ordenada por games, partidos ganados o puntos.
- **Unir jugadores**: si alguien quedó dos veces, o se registró con dos emails, sus pozos pasan a un solo jugador y a la cuenta que se elija. Está en el menú ⋮ de su ficha.
- **Grupos**: juntan varios pozos, con tabla acumulada y gráfico de evolución.
- **Jugadores**: lista, ficha con estadísticas e invitación por email para vincular la cuenta.
- **Clases**: agenda del profe, de 1 a 4 alumnos, con clases sueltas o packs de 3 y 5, y exportación al calendario del teléfono (`.ics`).

### Quién ve qué

| Rol | Acceso |
|---|---|
| Jugador | Los pozos en los que participa, sus grupos, su ficha y su historial |
| Admin | Además, crea pozos y maneja Jugadores y Clases |
| Superadmin | Además, ve todos los pozos y entra a `/admin`: invitar admins, cambiar roles y abrir o cerrar el registro |

## Tecnología

React 19, TypeScript y Vite 8, con React Router 7, Tailwind v4 y componentes estilo shadcn/ui sobre Base UI. El backend es Firebase: Auth (email o Google), Cloud Firestore y Hosting. No hay servidor propio: los permisos los controla [`firestore.rules`](firestore.rules).

## Desarrollo

Hace falta Node 22.12 o más nuevo.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

La app abre en http://localhost:3000. Antes, completá en `.env.local` las variables `VITE_FIREBASE_*` con la configuración web del proyecto (consola de Firebase → Configuración del proyecto).

> **Ojo:** si `.env.local` apunta a `padel-galaxy-1c7a2`, lo que hagas en local se guarda en la base de producción. Para usar los emuladores, poné `VITE_USE_FIREBASE_EMULATORS=1` y levantalos con `firebase emulators:start --only auth,firestore` (necesita Java y `firebase-tools`).

### Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Revisa los tipos y compila en `dist/` |
| `npm run preview` | Sirve lo compilado |
| `npm run lint` | ESLint |
| `npm test` | Pruebas unitarias y de componentes |
| `npm run test:rules` | Pruebas de las reglas de Firestore (Java y `firebase-tools`) |
| `npm run test:e2e` | Pruebas de punta a punta con Playwright (Java, `firebase-tools` y Chromium) |

Cómo preparar cada tipo de prueba está en [TESTING.md](TESTING.md).

## Publicar

Un push a `main` publica la app con GitHub Actions: primero corren las pruebas de las reglas, después las unitarias y la compilación. Si algo falla, no se publica. Cada pull request del mismo repositorio recibe una URL de prueba. Las pruebas de punta a punta no corren en CI.

**Las reglas y los índices de Firestore no se publican solos.** Si cambian, hay que subirlos a mano, con una cuenta de servicio:

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/ruta/a/la/clave.json
npm run deploy-rules
node scripts/deploy-indexes.mjs
```

### Dar permisos

La persona tiene que haber entrado al menos una vez, y volver a iniciar sesión después del cambio. Usa la misma variable `GOOGLE_APPLICATION_CREDENTIALS`; con `--remove` se quita el permiso.

```bash
npm run set-admin -- persona@ejemplo.com
node scripts/set-superadmin.mjs persona@ejemplo.com
```

El permiso queda en el perfil de la persona (`users/{uid}.role`), el mismo que se ve y se quita desde `/admin`. A quien se hizo admin con una versión anterior del script hay que pasárselo una vez más: hasta entonces, “Quitar como admin” no le saca el acceso.

Los demás admins se pueden invitar desde `/admin`. Los emails de invitación los envía la extensión de Firebase "Trigger Email from Firestore", que lee la colección `mail`.

## Estructura

```
src/
├── main.tsx, router.tsx   Arranque y rutas, con sus permisos
├── routes/                Una página por ruta
├── components/
│   ├── shell/             Marco de la app: barras, menú y scroll
│   ├── pozo/              Crear, jugar y ver pozos y grupos
│   ├── class/             Agenda de clases
│   ├── player/, history/, settings/, admin/, landing/, login/
│   └── ui/                Componentes base
├── contexts/              Sesión y rol
├── hooks/                 Datos en vivo de Firestore y estado de la interfaz
└── lib/
    ├── pozo/              Emparejamientos y canchas, tabla, creación y formato guardado
    ├── storage.ts         Lectura y escritura de pozos
    └── classes.ts, players.ts, groups.ts, calendar.ts…
public/                    Íconos, manifest y service worker
scripts/                   Tareas de administración y migraciones
tests/rules/, e2e/         Pruebas de reglas y de punta a punta
```

## Para tener en cuenta al tocar el código

- **El documento no hace scroll.** Las barras son filas de una columna y solo se mueve `<main id="contenido">`. No las pases a `fixed` ni a `sticky` sobre el documento: en iOS quedaban en el medio de la pantalla. Ver [`app-shell.tsx`](src/components/shell/app-shell.tsx) y [`keyboard.ts`](src/lib/keyboard.ts).
- **Los resultados se guardan de a uno**, en `scores.<matchId>`, para que dos teléfonos no se pisen. Todo cambio en `matches` tiene que pasar por `stampSchedule`, o las reglas lo rechazan. Ver [`codec.ts`](src/lib/pozo/codec.ts).
- **Emparejamientos**: `balanced` cruza a los que vienen ganando entre sí, `random` sortea y `snake` junta al más fuerte con el más débil (solo en americano). Antes que el nivel va no repetir: cada ronda se elige planeando todas las que faltan, para que se repitan lo menos posible compañeros, rivales y canchas. Ver [`planner.ts`](src/lib/pozo/planner.ts) y [`algorithms.ts`](src/lib/pozo/algorithms.ts).
- **Cada clase es un documento.** Las de un pack comparten `packageId`, así cada una se mueve o se cancela sola.
- **No es una app offline**: el service worker guarda la interfaz, no los datos.
- Las dependencias se instalan con `npm`; CI usa `package-lock.json`.
