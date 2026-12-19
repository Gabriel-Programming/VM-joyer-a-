import { cacheLife } from "next/cache";
import { medusa, medusaConfigurado, obtenerRegionChile } from "./medusa";
import { bd, bdConfigurada, type FilaProducto } from "./bd";
import {
  productos as catalogoLocal,
  type Metal,
  type Producto,
} from "./productos";

type ProductoMedusa = {
  handle: string;
  title: string;
  metadata: {
    metal?: Metal;
    imagen?: string;
    ancho?: number;
    alto?: number;
    alt?: string;
    destacado?: boolean;
  } | null;
  variants: { calculated_price?: { calculated_amount?: number } }[] | null;
};

// Se guarda en caché unos minutos: nombres, fotos y precios cambian poco.
// El stock NO pasa por aquí: la ficha lo pide en vivo desde el navegador.
// Devuelve null si Medusa no responde (un error lanzado aquí rompería el
// prerenderizado); ese null se vuelve a intentar al minuto.
async function catalogoMedusa(): Promise<Producto[] | null> {
  "use cache";
  cacheLife("minutes");

  const products: ProductoMedusa[] = [];
  try {
    const region_id = await obtenerRegionChile();
    // Son 142 modelos: se piden de a 100 hasta tenerlos todos.
    for (let offset = 0; ; offset += 100) {
      const pagina = await medusa<{
        products: ProductoMedusa[];
        count: number;
      }>("/store/products", {
        query: {
          region_id,
          limit: "100",
          offset: String(offset),
          fields: "handle,title,metadata,*variants.calculated_price",
        },
      });
      products.push(...pagina.products);
      if (products.length >= pagina.count || pagina.products.length === 0)
        break;
    }
  } catch (error) {
    console.warn(
      "[catálogo] Medusa no respondió; se muestra el catálogo de respaldo.",
      error instanceof Error ? error.message : error,
    );
    return null;
  }

  return ordenar(
    products
      .filter((p) => p.metadata?.imagen && p.metadata.metal)
      .map((p) => ({
        slug: p.handle,
        nombre: p.title,
        metal: p.metadata!.metal!,
        // Sin precio en Medusa = precio a confirmar (se cotiza por WhatsApp).
        ...rangoPrecios(
          (p.variants ?? []).map((v) => v.calculated_price?.calculated_amount),
        ),
        imagen: p.metadata!.imagen!,
        ancho: p.metadata!.ancho ?? 1000,
        alto: p.metadata!.alto ?? 1000,
        alt: p.metadata!.alt ?? p.title,
        destacado: p.metadata!.destacado === true,
      })),
  );
}

// Sin servidor de Medusa (la tienda publicada gratis en Vercel): se lee la
// misma base de Medusa en Supabase, en solo lectura. Lo que se cambie en el
// panel de Medusa (precio, foto, nombre) aparece en la página al minuto.
async function catalogoBD(): Promise<Producto[] | null> {
  "use cache";
  cacheLife("minutes");

  let filas: FilaProducto[];
  try {
    filas = await bd()<FilaProducto[]>`
      select handle, title, metadata, precio, precio_max from tienda.productos
    `;
  } catch (error) {
    console.warn(
      "[catálogo] La base no respondió; se muestra el catálogo de respaldo.",
      error instanceof Error ? error.message : error,
    );
    return null;
  }

  return ordenar(
    filas
      .map((f) => ({
        ...f,
        m: (f.metadata ?? {}) as ProductoMedusa["metadata"],
      }))
      .filter((f) => f.m?.imagen && f.m.metal)
      .map((f) => ({
        slug: f.handle,
        nombre: f.title,
        metal: f.m!.metal!,
        precio: precioValido(f.precio),
        precioHasta: precioValido(f.precio_max),
        imagen: f.m!.imagen!,
        ancho: f.m!.ancho ?? 1000,
        alto: f.m!.alto ?? 1000,
        alt: f.m!.alt ?? f.title,
        destacado: f.m!.destacado === true,
      })),
  );
}

// Un precio en cero, negativo o ilegible nunca se muestra: queda como
// "precio a confirmar" y el pedido se cotiza por WhatsApp.
// El precio que se muestra es el de la talla más barata; precioHasta, el de la
// más cara (cada talla puede tener su propio precio en el panel).
function rangoPrecios(valores: unknown[]): {
  precio: number | null;
  precioHasta: number | null;
} {
  const validos = valores
    .map(precioValido)
    .filter((v): v is number => v !== null);
  if (!validos.length) return { precio: null, precioHasta: null };
  return { precio: Math.min(...validos), precioHasta: Math.max(...validos) };
}

function precioValido(valor: unknown): number | null {
  const numero = Number(valor);
  return valor !== null &&
    valor !== undefined &&
    Number.isFinite(numero) &&
    numero > 0
    ? numero
    : null;
}

function ordenar(lista: Producto[]): Producto[] {
  const orden = (slug: string) => {
    const i = catalogoLocal.findIndex((p) => p.slug === slug);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return lista.sort((a, b) => orden(a.slug) - orden(b.slug));
}

/**
 * Catálogo de la tienda, de la fuente más completa disponible:
 * 1. Medusa (en el computador del taller, con carrito);
 * 2. la base de Medusa en Supabase, en solo lectura (la página publicada);
 * 3. el catálogo de respaldo local, si nada responde.
 */
export async function obtenerCatalogo(): Promise<Producto[]> {
  const productos = medusaConfigurado
    ? await catalogoMedusa()
    : bdConfigurada
      ? await catalogoBD()
      : null;
  return productos && productos.length > 0 ? productos : catalogoLocal;
}

export async function obtenerProducto(slug: string) {
  return (await obtenerCatalogo()).find((p) => p.slug === slug);
}
