# VM Joyería SpA — tienda en línea

Tienda B2C de **VM Joyería SpA** (Santiago, Chile): argollas y anillos de
**plata 950**, **oro 18K** y **argollas de matrimonio** (plata 950 con lámina de
oro). Vende solo dentro de Chile, en pesos chilenos (CLP) con IVA incluido.

| Qué | Dirección |
|---|---|
| Tienda (Vercel) | https://vm-joyeria.vercel.app |
| Panel de administración (Medusa en Azure) | https://vm-joyeria-admin-cqfca5bpdrerh5c9.brazilsouth-01.azurewebsites.net/app |

## Tecnologías

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_22-5FA04E?logo=nodedotjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Medusa](https://img.shields.io/badge/Medusa_2-7C3AED?logo=medusa&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
![Azure](https://img.shields.io/badge/Azure_App_Service-0078D4?logo=microsoftazure&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white)
![Swiper](https://img.shields.io/badge/Swiper-6332F6?logo=swiper&logoColor=white)
![PhotoSwipe](https://img.shields.io/badge/PhotoSwipe-222222)

| Parte | Tecnología |
|---|---|
| Lenguaje | TypeScript (todo el código, tienda y backend) |
| Entorno de ejecución | Node.js 22 LTS |
| Tienda | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Galería y carrusel | PhotoSwipe (zoom) y Swiper (modelos similares) |
| Backend y panel | Medusa 2.22 |
| Base de datos | PostgreSQL en Supabase (São Paulo) |
| Hosting de la tienda | Vercel |
| Hosting de Medusa | Azure App Service (Brazil South) |
| Publicación automática | GitHub Actions (Medusa) y Vercel (tienda) |

## Cómo está armado

```text
 Cliente ──► Tienda Next.js (Vercel) ──lee──► Supabase (PostgreSQL, São Paulo)
                                                    ▲
 Administrador ──► Panel Medusa (Azure App Service) ┘ lee y escribe
```

- **Tienda:** Next.js 16 (App Router), React 19, Tailwind CSS 4, Swiper y PhotoSwipe.
- **Backend:** Medusa 2.22 en `backend/` (región Chile, IVA 19 %, bodega
  "Taller VM Joyería", 142 productos con 17 tallas cada uno).
- **Base de datos:** Supabase. Medusa guarda ahí todo; la tienda solo lee dos
  vistas con un usuario de solo lectura, así que lo que se cambie en el panel
  (precio, stock, foto, nombre) aparece en la tienda en uno o dos minutos.
- **Pedidos:** el cliente agrega al carrito y en **"Ir a pagar"** completa sus
  datos (nombre, apellido, dirección, comuna, ciudad y RUT). El pedido llega por
  WhatsApp con todo escrito; el método de pago figura como "Falta confirmar"
  hasta integrar el pago en línea, que queda para el final.

## Estructura del repositorio

```text
app/                      Páginas de la tienda (App Router)
  api/stock/[handle]/     Stock por talla en vivo (lee Supabase)
  api/mantener-activa/    Visita diaria para que Supabase no pause la base
components/               Componentes de la tienda
lib/                      Datos, catálogo, conexión a la base y utilidades
public/joyas/             Fotos de los modelos y pasos del medidor
backend/                  Medusa (monorepo Turborepo)
  apps/backend/
    medusa-config.ts      Configuración (base, CORS, secretos)
    src/api/middlewares.ts  Reglas del panel (precios y stock no negativos)
    src/scripts/          Scripts de datos (ver más abajo)
.github/workflows/
  medusa-azure.yml        Publica Medusa en Azure en cada cambio de backend/
vercel.json               Tarea diaria de Vercel (mantener-activa)
medusa-vm/seed-vm.ts      Copia antigua del script; la vigente está en backend/
```

## Desarrollo local

Necesitas **Node.js 22 LTS**.

### Tienda

```bash
npm install
npm run dev
```

Abre http://localhost:3000. La tienda elige de dónde leer el catálogo, en este orden:

1. **Medusa**, si `.env.local` tiene `NEXT_PUBLIC_MEDUSA_BACKEND_URL` y
   `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` (activa también el carrito de Medusa).
2. **Supabase**, si tiene `CATALOGO_DB_URL` (así funciona la tienda publicada).
3. **Catálogo de respaldo** (`lib/catalogo-datos.json`) si no hay ninguna de las dos.

### Medusa

```bash
cd backend
npm install
cd apps/backend
npm run dev
```

El panel queda en http://localhost:9000/app. Necesita un archivo
`backend/apps/backend/.env` con: `DATABASE_URL`, `STORE_CORS`, `ADMIN_CORS`,
`AUTH_CORS`, `JWT_SECRET`, `COOKIE_SECRET` y `AUTH_MFA_ENCRYPTION_KEY`.

### Scripts de datos

Se ejecutan dentro de `backend/apps/backend` con `npx medusa exec <script>`,
en este orden, solo al preparar una base nueva (ya están aplicados en Supabase):

| Script | Qué hace |
|---|---|
| `src/scripts/seed-vm.ts` | Región Chile (CLP), canal de venta, bodega del taller y llave de la tienda |
| `src/scripts/solo-chile.ts` | Deja solo Chile: CLP con IVA incluido, IVA 19 %, "Retiro en el taller" y "Envío a domicilio" |
| `src/scripts/catalogo-completo.ts` | Los 142 modelos (`catalogo-vm.json`) con sus categorías y 17 tallas cada uno |
| `src/scripts/completar-precios.ts` | Pone el precio del catálogo a las tallas que no lo tienen (no pisa precios existentes) |

## Publicación

### Tienda → Vercel

Vercel publica solo cada vez que se sube algo a `main`. Variable necesaria en
Vercel (Settings → Environment Variables):

- `CATALOGO_DB_URL`: conexión de Supabase con el usuario `tienda_lectura`
  (pooler en modo transacción, puerto 6543).

### Medusa → Azure App Service

El workflow `.github/workflows/medusa-azure.yml` se ejecuta cuando cambia algo en
`backend/` (o a mano desde la pestaña **Actions**). Compila el servidor y el panel
en GitHub y sube la app lista a Azure (plan Básico B1, Brazil South, Node 22).

- Secreto en GitHub: `AZURE_WEBAPP_PUBLISH_PROFILE` (perfil de publicación de Azure).
- Variables en Azure (Configuración → Variables de entorno): `DATABASE_URL`
  (pooler de Supabase en modo sesión), `JWT_SECRET`, `COOKIE_SECRET`,
  `AUTH_MFA_ENCRYPTION_KEY`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`,
  `NODE_ENV=production`, `MEDUSA_DISABLE_TELEMETRY=true` y
  `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.
- En Azure deben estar activos **Siempre activado** y las **credenciales de
  publicación de autenticación básica de SCM**.

## Cómo funciona

### Precios

- Todo se vende **por unidad**. En la ficha el cliente elige **"Solo uno"** o
  **"El par (2)"**; el par cuesta el doble y pide dos tallas.
- Los precios vienen de los tres catálogos PDF del cliente y se editan en el panel
  (Productos → modelo → Editar precios). **Cada talla puede tener su propio precio:**
  la ficha muestra el de la talla elegida (el par suma las dos tallas) y, si las
  tallas no cuestan lo mismo, la tarjeta y la ficha dicen "Desde" con el más bajo.
- El panel **rechaza precios y stock negativos** al guardar (`middlewares.ts`), y
  la tienda muestra "Precio a confirmar" si un precio queda en 0 o negativo.

### Carrito y pedido

- En la ficha: **"Agregar al carrito"** (uno o el par) y **"Consultar por WhatsApp"**.
  Los modelos sin precio solo muestran "Cotizar por WhatsApp".
- Sin servidor de Medusa (la tienda publicada), el carrito se guarda en el
  navegador del cliente; con Medusa configurado usa los carritos de Medusa.
- **"Ir a pagar"** abre una ventana con nombre, apellido, dirección, comuna
  (con sugerencias), ciudad y RUT (se formatea solo y se valida el dígito
  verificador). El método de pago dice "Falta confirmar".
- Al confirmar se abre WhatsApp con el pedido y los datos; luego el cliente puede
  vaciar el carrito.

### Stock por talla

- Cada talla (8 a 24) es una variante con su inventario en "Taller VM Joyería".
- La ficha consulta el stock en vivo: con unidades muestra "lista para despacho";
  sin unidades, "se fabrica a pedido" (se permite vender sin stock).
- Mientras los pedidos se cierren por WhatsApp, el stock se ajusta a mano en el
  panel (Inventario).

### Medidor de talla (`/medidor`)

- Dos formas: **tira de papel** (con fotos del paso a paso tomadas del catálogo)
  o **un anillo que ya le quede**, ambas medidas con una regla.
- Fórmula: talla chilena = contorno en mm − 40. La talla elegida se guarda en el
  navegador y se usa en la ficha.

### Supabase en solo lectura

- Usuario `tienda_lectura`: solo puede leer las vistas `tienda.productos` y
  `tienda.stock` (nada de clientes, pedidos ni usuarios).
- `tienda.productos` ignora precios en 0 o negativos.
- El plan gratis de Supabase pausa la base tras una semana sin uso; la tarea
  diaria de `vercel.json` la mantiene activa.

## Páginas

| Ruta | Archivo | Qué es |
|---|---|---|
| `/` | `app/page.tsx` | Inicio con la colección filtrable (Matrimonio, Plata 950, Oro 18K) |
| `/producto/[slug]` | `app/producto/[slug]/page.tsx` | Ficha: zoom, uno o el par, tallas con stock y modelos similares |
| `/carrito` | `app/carrito/page.tsx` | Carrito con "Ir a pagar" (formulario de datos) y consulta por WhatsApp |
| `/medidor` | `app/medidor/page.tsx` | Medidor de talla |

## Componentes (`components/`)

- **Inicio:** `Header` (fija al bajar), `MenuMovil`, `Hero`, `FranjaConfianza`,
  `Categorias`, `Coleccion` (filtros y "Ver más modelos"), `TarjetaProducto`,
  `MedidorTeaser`, `PasosPedido`, `Contacto`, `Footer`.
- **Ficha:** `FichaAnillo`, `GaleriaZoom` (PhotoSwipe) y `ModelosSimilares` (Swiper).
- **Medidor:** `Medidor`.
- **Carrito:** `CarritoProvider` (carrito de Medusa o, sin servidor de Medusa,
  guardado en el navegador), `BotonCarrito`, `Carrito` y `FormularioPago`
  (ventana con los datos del cliente y RUT validado).

## Datos y lógica (`lib/`)

- `catalogo.ts`: catálogo desde Medusa o Supabase (en caché unos minutos) con respaldo local.
- `bd.ts`: conexión de solo lectura a Supabase.
- `medusa.ts`: cliente de la API de tienda de Medusa.
- `catalogo-datos.json`: los 142 modelos de respaldo (el backend usa una copia en `catalogo-vm.json`).
- `productos.ts`: tipos, materiales y formato de precio.
- `tallas.ts`: fórmula de talla y talla guardada en el navegador.
- `contacto.ts`: WhatsApp, Instagram y TikTok.
- `rut.ts`: formato chileno del RUT (12.345.678-5) y dígito verificador (módulo 11).
- `comunas.ts`: comunas de la Región Metropolitana para sugerir en el formulario.

## Diseño

- Adaptable a teléfono, tablet y escritorio: bajo 1024 px la navegación pasa a
  `MenuMovil`; desde 768 px la ficha muestra foto y compra lado a lado.
- Paleta y tipografías en `app/globals.css` (bloque `@theme`; Tailwind 4 no usa
  `tailwind.config.js`). Fuentes Cormorant Garamond y Jost en `app/layout.tsx`.

## Seguridad

- No subir a GitHub archivos `.env`, `.env.local`, perfiles de publicación ni
  llaves SSH (`.gitignore` ya ignora `.env*`).
- Las contraseñas y claves viven solo en Vercel, Azure y los `.env` locales.

## Pendientes

- **Datos del cliente:** plazo de fabricación (`[PLAZO]`), precio del envío a
  domicilio (hoy $4.990 provisorio en `solo-chile.ts`), dirección del taller,
  política de cambios y devoluciones, y confirmar que los precios de las argollas
  de matrimonio son de venta al público.
- Páginas legales, SEO y vistas previas para redes sociales.
- Sanity (contenido editable) y conexión con el sistema de Sercotec.
- **Pago en línea** (Webpay, Mercado Pago o Flow): se deja para el final.
