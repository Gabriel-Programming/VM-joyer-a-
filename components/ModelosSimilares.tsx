"use client";

import { useState, useSyncExternalStore } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as InstanciaSwiper } from "swiper";
import { A11y, Keyboard } from "swiper/modules";
import "swiper/css";
import "swiper/css/a11y";
import { LINEA, type Producto } from "@/lib/productos";
import TarjetaProducto from "./TarjetaProducto";

const sinSuscripcion = () => () => {};

/** Carrusel (Swiper) de otros modelos de la misma línea, bajo la ficha. */
export default function ModelosSimilares({
  titulo,
  productos,
  metal,
}: {
  titulo: string;
  productos: Producto[];
  metal: Producto["metal"];
}) {
  // Flechas propias: mueven el carrusel y se apagan en los extremos.
  const [carrusel, setCarrusel] = useState<InstanciaSwiper | null>(null);
  const [extremos, setExtremos] = useState({ inicio: true, fin: false });
  const actualizar = (s: InstanciaSwiper) =>
    setExtremos({ inicio: s.isBeginning, fin: s.isEnd });
  // Swiper solo corre en el navegador (usa la hora al iniciar, lo que impide
  // prerenderizar). En el servidor va una fila desplazable con las mismas tarjetas.
  const enNavegador = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );

  if (productos.length === 0) return null;

  const claseFlecha =
    "flex size-11 cursor-pointer items-center justify-center border border-tinta bg-papel hover:bg-arena disabled:cursor-default disabled:border-linea disabled:text-linea disabled:hover:bg-papel";

  return (
    <section
      aria-labelledby="similares-titulo"
      className="border-t border-linea bg-papel"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 pt-12 pb-16 sm:px-8 lg:pt-16 lg:pb-20">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex flex-col gap-2">
            <span className="etiqueta text-oro-profundo">{LINEA[metal]}</span>
            <h2
              id="similares-titulo"
              className="font-display text-[clamp(30px,3vw,42px)] leading-tight font-medium"
            >
              {titulo}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => carrusel?.slidePrev()}
              disabled={!carrusel || extremos.inicio}
              aria-label="Modelos anteriores"
              className={claseFlecha}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 12H4M10 6l-6 6 6 6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => carrusel?.slideNext()}
              disabled={!carrusel || extremos.fin}
              aria-label="Más modelos"
              className={claseFlecha}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 12h16M14 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        {enNavegador ? (
          <Swiper
            modules={[Keyboard, A11y]}
            onSwiper={(s) => {
              setCarrusel(s);
              actualizar(s);
            }}
            onSlideChange={actualizar}
            onResize={actualizar}
            keyboard={{ enabled: true, onlyInViewport: true }}
            a11y={{
              enabled: true,
              containerMessage: "Modelos similares",
              slideLabelMessage: "Modelo {{index}} de {{slidesLength}}",
            }}
            slidesPerView={1.6}
            spaceBetween={16}
            breakpoints={{
              640: { slidesPerView: 2.5, spaceBetween: 24 },
              1024: { slidesPerView: 4, spaceBetween: 24 },
            }}
            className="w-full"
          >
            {productos.map((p) => (
              <SwiperSlide key={p.slug}>
                <TarjetaProducto producto={p} />
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <ul className="flex gap-4 overflow-x-auto sm:gap-6">
            {productos.map((p) => (
              <li
                key={p.slug}
                className="w-[60%] flex-none sm:w-[38%] lg:w-[calc(25%-18px)]"
              >
                <TarjetaProducto producto={p} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
