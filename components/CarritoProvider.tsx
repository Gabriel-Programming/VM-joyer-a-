"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { ErrorMedusa, medusa, medusaConfigurado, obtenerRegionChile } from "@/lib/medusa";

export type LineaCarrito = {
  id: string;
  titulo: string;
  talla: string;
  slug: string;
  /** Ruta local de la foto (ej. /joyas/plata-m17.jpg) o null */
  imagen: string | null;
  precio: number;
  cantidad: number;
  /** Texto que reemplaza a la talla, ej. "Par · tallas 12 y 15". */
  detalle: string | null;
};

/** Datos extra que viajan con la línea del pedido. */
export type DatosLinea = { detalle?: string };

/** Lo que la ficha manda al carrito: una pieza en una talla. */
export type NuevaLinea = {
  /** Variante de Medusa (solo cuando hay servidor de Medusa). */
  variantId?: string;
  slug: string;
  titulo: string;
  talla: string;
  imagen: string | null;
  precio: number;
  datos?: DatosLinea;
};

export type Carrito = { id: string; lineas: LineaCarrito[]; total: number };

type CarritoMedusa = {
  id: string;
  total: number;
  completed_at: string | null;
  items?: {
    id: string;
    product_title: string;
    variant_title: string;
    product_handle: string;
    thumbnail: string | null;
    unit_price: number;
    quantity: number;
    metadata?: DatosLinea | null;
  }[];
};

type Contexto = {
  carrito: Carrito | null;
  /** Número de piezas en el carrito */
  cantidad: number;
  /** true cuando ya se intentó recuperar el carrito guardado */
  listo: boolean;
  agregar: (linea: NuevaLinea) => Promise<void>;
  quitar: (lineaId: string) => Promise<void>;
  vaciar: () => void;
};

const ContextoCarrito = createContext<Contexto | null>(null);

// ---------------------------------------------------------------------------
// Carrito local: sin servidor de Medusa (la tienda publicada), el carrito se
// guarda en el navegador y el pedido se cierra por WhatsApp.
// ---------------------------------------------------------------------------

const CLAVE_LOCAL = "vm-carrito-local";
const SIN_LINEAS: LineaCarrito[] = [];
let memoria: { texto: string | null; lineas: LineaCarrito[] } = {
  texto: null,
  lineas: SIN_LINEAS,
};
const oyentes = new Set<() => void>();

function lineaValida(l: unknown): l is LineaCarrito {
  if (!l || typeof l !== "object") return false;
  const x = l as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.titulo === "string" &&
    typeof x.talla === "string" &&
    typeof x.slug === "string" &&
    typeof x.precio === "number" &&
    x.precio > 0 &&
    typeof x.cantidad === "number" &&
    Number.isInteger(x.cantidad) &&
    x.cantidad > 0
  );
}

function leerLocal(): LineaCarrito[] {
  let texto: string | null;
  try {
    texto = window.localStorage.getItem(CLAVE_LOCAL);
  } catch {
    // Sin almacenamiento: el carrito vive en memoria mientras la pestaña esté abierta.
    return memoria.lineas;
  }
  if (texto !== memoria.texto) {
    let lineas: LineaCarrito[] = SIN_LINEAS;
    try {
      const datos: unknown = texto ? JSON.parse(texto) : [];
      if (Array.isArray(datos)) lineas = datos.filter(lineaValida);
    } catch {
      // Dato dañado: se parte con el carrito vacío.
    }
    memoria = { texto, lineas };
  }
  return memoria.lineas;
}

function escribirLocal(lineas: LineaCarrito[]) {
  const texto = JSON.stringify(lineas);
  try {
    if (lineas.length) window.localStorage.setItem(CLAVE_LOCAL, texto);
    else window.localStorage.removeItem(CLAVE_LOCAL);
  } catch {
    // Sin almacenamiento: queda en memoria.
  }
  memoria = { texto: lineas.length ? texto : null, lineas };
  oyentes.forEach((avisar) => avisar());
}

function suscribirLocal(avisar: () => void) {
  oyentes.add(avisar);
  // Si el cliente tiene la tienda abierta en otra pestaña, ambas se sincronizan.
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE_LOCAL) avisar();
  };
  window.addEventListener("storage", alCambiar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", alCambiar);
  };
}

const sinCambios = () => () => {};

// ---------------------------------------------------------------------------
// Carrito de Medusa (cuando la tienda tiene servidor de Medusa configurado).
// ---------------------------------------------------------------------------

const CLAVE = "vm-carrito";

function rutaLocal(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).pathname;
  } catch {
    return url.startsWith("/") ? url : null;
  }
}

function convertir(c: CarritoMedusa): Carrito {
  return {
    id: c.id,
    total: c.total,
    lineas: (c.items ?? []).map((i) => ({
      id: i.id,
      titulo: i.product_title,
      talla: i.variant_title,
      slug: i.product_handle,
      imagen: rutaLocal(i.thumbnail),
      precio: i.unit_price,
      cantidad: i.quantity,
      detalle: i.metadata?.detalle ?? null,
    })),
  };
}

function idGuardado(): string | null {
  try {
    return window.localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

function guardarId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(CLAVE, id);
    else window.localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento: el carrito dura mientras la pestaña esté abierta.
  }
}

export function CarritoProvider({ children }: { children: React.ReactNode }) {
  // --- Local ---
  const lineasLocales = useSyncExternalStore(
    suscribirLocal,
    leerLocal,
    () => SIN_LINEAS,
  );
  // false en el servidor y en la primera pintura; true ya en el navegador.
  const enNavegador = useSyncExternalStore(
    sinCambios,
    () => true,
    () => false,
  );

  // --- Medusa ---
  const [carritoMedusa, setCarritoMedusa] = useState<Carrito | null>(null);
  const [medusaListo, setMedusaListo] = useState(false);

  // Recupera el carrito de Medusa de una visita anterior.
  useEffect(() => {
    if (!medusaConfigurado) return;
    let vigente = true;
    (async () => {
      const id = idGuardado();
      if (id) {
        try {
          const { cart } = await medusa<{ cart: CarritoMedusa }>(
            `/store/carts/${id}`,
          );
          if (cart.completed_at) guardarId(null);
          else if (vigente) setCarritoMedusa(convertir(cart));
        } catch (error) {
          // 404: el carrito ya no existe. Otros errores: Medusa caído, se conserva el id.
          if (error instanceof ErrorMedusa && error.status === 404) {
            guardarId(null);
          }
        }
      }
      if (vigente) setMedusaListo(true);
    })();
    return () => {
      vigente = false;
    };
  }, []);

  const carrito = useMemo<Carrito | null>(() => {
    if (medusaConfigurado) return carritoMedusa;
    if (!lineasLocales.length) return null;
    return {
      id: "local",
      lineas: lineasLocales,
      total: lineasLocales.reduce((s, l) => s + l.precio * l.cantidad, 0),
    };
  }, [carritoMedusa, lineasLocales]);

  const agregar = useCallback(
    async (nueva: NuevaLinea) => {
      if (!medusaConfigurado) {
        // Misma pieza y misma talla: se suma una unidad a la línea existente.
        const id = `${nueva.slug}|${nueva.talla}|${nueva.datos?.detalle ?? ""}`;
        const actuales = leerLocal();
        const existente = actuales.find((l) => l.id === id);
        escribirLocal(
          existente
            ? actuales.map((l) =>
                l.id === id ? { ...l, cantidad: l.cantidad + 1 } : l,
              )
            : [
                ...actuales,
                {
                  id,
                  titulo: nueva.titulo,
                  talla: nueva.talla,
                  slug: nueva.slug,
                  imagen: nueva.imagen,
                  precio: nueva.precio,
                  cantidad: 1,
                  detalle: nueva.datos?.detalle ?? null,
                },
              ],
        );
        return;
      }

      if (!nueva.variantId) throw new Error("Falta la variante de Medusa.");
      let id = carritoMedusa?.id ?? idGuardado();
      if (!id) {
        const region_id = await obtenerRegionChile();
        const { cart } = await medusa<{ cart: CarritoMedusa }>("/store/carts", {
          method: "POST",
          body: { region_id },
        });
        id = cart.id;
        guardarId(id);
      }
      const { cart } = await medusa<{ cart: CarritoMedusa }>(
        `/store/carts/${id}/line-items`,
        {
          method: "POST",
          body: {
            variant_id: nueva.variantId,
            quantity: 1,
            metadata: nueva.datos,
          },
        },
      );
      setCarritoMedusa(convertir(cart));
    },
    [carritoMedusa?.id],
  );

  const quitar = useCallback(
    async (lineaId: string) => {
      if (!medusaConfigurado) {
        escribirLocal(leerLocal().filter((l) => l.id !== lineaId));
        return;
      }
      if (!carritoMedusa) return;
      const { parent } = await medusa<{ parent: CarritoMedusa }>(
        `/store/carts/${carritoMedusa.id}/line-items/${lineaId}`,
        { method: "DELETE" },
      );
      setCarritoMedusa(convertir(parent));
    },
    [carritoMedusa],
  );

  const vaciar = useCallback(() => {
    if (!medusaConfigurado) {
      escribirLocal([]);
      return;
    }
    guardarId(null);
    setCarritoMedusa(null);
  }, []);

  const valor = useMemo<Contexto>(
    () => ({
      carrito,
      cantidad: carrito?.lineas.reduce((n, l) => n + l.cantidad, 0) ?? 0,
      listo: medusaConfigurado ? medusaListo : enNavegador,
      agregar,
      quitar,
      vaciar,
    }),
    [carrito, medusaListo, enNavegador, agregar, quitar, vaciar],
  );

  return (
    <ContextoCarrito.Provider value={valor}>{children}</ContextoCarrito.Provider>
  );
}

export function useCarrito(): Contexto {
  const contexto = useContext(ContextoCarrito);
  if (!contexto) {
    throw new Error("useCarrito debe usarse dentro de <CarritoProvider>.");
  }
  return contexto;
}
