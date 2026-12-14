"use client";

import { useEffect, useState } from "react";
import { LINEA, type Metal, type Producto } from "@/lib/productos";
import TarjetaProducto from "./TarjetaProducto";

type Filtro = "destacados" | Metal;

const filtros: { valor: Filtro; texto: string }[] = [
  { valor: "destacados", texto: "Destacados" },
  { valor: "plata", texto: LINEA.plata },
  { valor: "oro", texto: LINEA.oro },
  { valor: "bicolor", texto: LINEA.bicolor },
];

// Los enlaces del menú y de las categorías abren la colección ya filtrada:
// /#plata, /#oro y /#matrimonio.
const POR_ANCLA: Record<string, Filtro> = {
  "#plata": "plata",
  "#oro": "oro",
  "#matrimonio": "bicolor",
};

const POR_PAGINA = 12;

export default function Coleccion({ productos }: { productos: Producto[] }) {
  const [filtro, setFiltro] = useState<Filtro>("destacados");
  const [mostrar, setMostrar] = useState(POR_PAGINA);

  const elegir = (f: Filtro) => {
    setFiltro(f);
    setMostrar(POR_PAGINA);
  };

  // El menú, las categorías y el pie de página enlazan a /#plata, /#oro y
  // /#matrimonio, y "Ver la colección" a /#coleccion. Next.js cambia el ancla
  // sin avisar (no hay evento "hashchange"), así que se escuchan los clics.
  useEffect(() => {
    const desdeAncla = (hash: string) => {
      const f = POR_ANCLA[hash];
      if (!f) return false;
      elegir(f);
      return true;
    };
    // Llegando desde otra página con el ancla ya puesta
    desdeAncla(window.location.hash);

    const alHacerClic = (e: MouseEvent) => {
      const enlace = (e.target as Element | null)?.closest?.("a[href]");
      if (!(enlace instanceof HTMLAnchorElement)) return;
      const url = new URL(enlace.href);
      if (url.pathname !== window.location.pathname || !url.hash) return;
      // Con el ancla ya puesta (segundo clic), Next.js no vuelve a bajar:
      // se baja a mano. Vale para #coleccion, #como-comprar y los filtros.
      const id = desdeAncla(url.hash)
        ? "coleccion"
        : decodeURIComponent(url.hash.slice(1));
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView(),
      );
    };
    const alCambiarAncla = () => desdeAncla(window.location.hash);

    document.addEventListener("click", alHacerClic);
    window.addEventListener("hashchange", alCambiarAncla);
    return () => {
      document.removeEventListener("click", alHacerClic);
      window.removeEventListener("hashchange", alCambiarAncla);
    };
  }, []);

  const lista =
    filtro === "destacados"
      ? productos.filter((p) => p.destacado)
      : productos.filter((p) => p.metal === filtro);
  const visibles = lista.slice(0, mostrar);

  return (
    <section id="coleccion" className="relative border-t border-linea bg-papel">
      {/* Anclas para llegar a la colección con un filtro ya elegido */}
      <span id="plata" aria-hidden="true" className="absolute top-0" />
      <span id="oro" aria-hidden="true" className="absolute top-0" />
      <span id="matrimonio" aria-hidden="true" className="absolute top-0" />

      <div className="mx-auto flex max-w-7xl flex-col gap-9 px-5 pt-16 pb-16 sm:px-8 lg:gap-11 lg:pt-24 lg:pb-26">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <div className="flex flex-col gap-2.5">
            <span className="etiqueta text-oro-profundo">Del catálogo</span>
            <h2 className="titulo-seccion">Elige tu colección</h2>
          </div>

          <div
            role="group"
            aria-label="Filtrar la colección"
            className="flex flex-wrap gap-2"
          >
            {filtros.map((f) => (
              <button
                key={f.valor}
                type="button"
                aria-pressed={filtro === f.valor}
                onClick={() => elegir(f.valor)}
                className={`min-h-11 cursor-pointer border border-tinta px-4.5 text-[15px] tracking-[0.06em] transition-colors sm:px-5.5 ${
                  filtro === f.valor
                    ? "bg-tinta text-marfil"
                    : "hover:bg-arena"
                }`}
              >
                {f.texto}
              </button>
            ))}
          </div>
        </div>

        {filtro !== "destacados" && (
          <p className="-mt-3 text-[15px] text-texto" aria-live="polite">
            {lista.length} modelos · el precio es por unidad; puedes pedir uno
            o el par
          </p>
        )}

        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
          {visibles.map((p) => (
            <li key={p.slug}>
              <TarjetaProducto producto={p} />
            </li>
          ))}
        </ul>

        {visibles.length < lista.length && (
          <button
            type="button"
            onClick={() => setMostrar((n) => n + POR_PAGINA)}
            className="mx-auto min-h-[54px] cursor-pointer border border-tinta px-8 text-[15px] tracking-[0.1em] uppercase hover:bg-arena"
          >
            Ver más modelos ({lista.length - visibles.length} restantes)
          </button>
        )}
      </div>
    </section>
  );
}
