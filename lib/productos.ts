import datos from "./catalogo-datos.json";

/** Línea del catálogo. "bicolor" = argollas de matrimonio en plata con lámina de oro. */
export type Metal = "plata" | "oro" | "bicolor";

export type Producto = {
  slug: string;
  nombre: string;
  metal: Metal;
  /**
   * Precio final por unidad en CLP (el par cuesta el doble).
   * null = precio a confirmar (se cotiza por WhatsApp).
   */
  precio: number | null;
  /**
   * Precio de la talla más cara, cuando las tallas no cuestan lo mismo
   * (ej. una talla con precio especial). null o igual a `precio` = precio único.
   */
  precioHasta?: number | null;
  imagen: string;
  ancho: number;
  alto: number;
  alt: string;
  /** Se muestra en el inicio cuando el filtro está en "Destacados". */
  destacado?: boolean;
};

export const MATERIAL: Record<Metal, string> = {
  plata: "Plata 950 nacional",
  oro: "Oro 18 kilates",
  bicolor: "Plata 950 con lámina de oro",
};

/** Nombre corto de cada línea, para filtros y menús. */
export const LINEA: Record<Metal, string> = {
  plata: "Plata 950",
  oro: "Oro 18K",
  bicolor: "Argollas de matrimonio",
};

// Catálogo de respaldo: se usa si Medusa no está configurado o no responde.
// Son los 142 modelos de los tres catálogos del cliente (plata 950, oro 18K y
// argollas de matrimonio en plata con oro). El mismo archivo lo usa el script
// de Medusa catalogo-completo.ts.
export const productos: Producto[] = datos.map((d) => ({
  slug: d.handle,
  nombre: d.titulo,
  metal: d.metal as Metal,
  precio: d.precio,
  imagen: d.imagen,
  ancho: d.ancho,
  alto: d.alto,
  alt: d.alt,
  destacado: d.destacado,
}));

/** true cuando las tallas del modelo no cuestan todas lo mismo. */
export function tienePreciosDistintos(p: Producto): boolean {
  return (
    p.precio !== null && p.precioHasta != null && p.precioHasta !== p.precio
  );
}

/** 150000 -> "$150.000" (formato chileno, igual en servidor y navegador). */
export function formatoPrecio(valor: number): string {
  return "$" + valor.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
