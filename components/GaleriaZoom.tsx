"use client";

import { useEffect, useId } from "react";
import Image from "next/image";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import "photoswipe/style.css";

export type Foto = { src: string; ancho: number; alto: number; alt: string };

/**
 * Foto de la ficha con zoom (PhotoSwipe): al tocarla se abre en pantalla
 * completa y se puede acercar con los dedos, con doble toque o con la rueda.
 * Recibe una lista: si el cliente agrega más fotos de un modelo, se recorren
 * con flechas o deslizando dentro del visor.
 */
export default function GaleriaZoom({ fotos }: { fotos: Foto[] }) {
  const id = `galeria-${useId().replace(/:/g, "")}`;
  const [principal, ...resto] = fotos;

  useEffect(() => {
    const lightbox = new PhotoSwipeLightbox({
      gallery: `#${id}`,
      children: "a",
      pswpModule: () => import("photoswipe"),
      bgOpacity: 0.94,
      secondaryZoomLevel: 2,
      maxZoomLevel: 4,
      showHideAnimationType: "zoom",
      counter: fotos.length > 1,
      // Textos del visor en español
      closeTitle: "Cerrar",
      zoomTitle: "Acercar o alejar",
      arrowPrevTitle: "Foto anterior",
      arrowNextTitle: "Foto siguiente",
      errorMsg: "No se pudo cargar la foto.",
      indexIndicatorSep: " de ",
    });
    lightbox.init();
    return () => lightbox.destroy();
  }, [id, fotos.length]);

  if (!principal) return null;

  return (
    <div id={id} className="flex flex-col gap-3 md:sticky md:top-28">
      <a
        href={principal.src}
        data-pswp-width={principal.ancho}
        data-pswp-height={principal.alto}
        target="_blank"
        rel="noreferrer"
        aria-label={`Ampliar foto: ${principal.alt}`}
        className="group relative block cursor-zoom-in overflow-hidden"
      >
        <Image
          src={principal.src}
          alt={principal.alt}
          width={principal.ancho}
          height={principal.alto}
          preload
          sizes="(min-width: 768px) 45vw, 90vw"
          className="aspect-[9/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span
          aria-hidden="true"
          className="absolute right-3 bottom-3 flex items-center gap-2 bg-tinta/80 px-3 py-2 text-[13px] tracking-[0.06em] text-marfil"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5M11 8v6M8 11h6" />
          </svg>
          Toca para ampliar
        </span>
      </a>

      {resto.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {resto.map((f) => (
            <li key={f.src}>
              <a
                href={f.src}
                data-pswp-width={f.ancho}
                data-pswp-height={f.alto}
                target="_blank"
                rel="noreferrer"
                aria-label={`Ampliar foto: ${f.alt}`}
                className="block cursor-zoom-in"
              >
                <Image
                  src={f.src}
                  alt={f.alt}
                  width={f.ancho}
                  height={f.alto}
                  sizes="120px"
                  className="aspect-square w-full object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
