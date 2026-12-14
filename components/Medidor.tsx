"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { decimal, guardarTalla, tallaDesdeContorno } from "@/lib/tallas";

type Metodo = "tira" | "anillo";

const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

// Pasos de la tira de papel, con las fotos de la guía "Toma de medida virtual"
// de los catálogos del cliente. Se mide con una regla de verdad: así la talla
// sale exacta en cualquier pantalla, sin calibrar nada.
const PASOS_TIRA = [
  {
    imagen: "/joyas/medida/paso-1.jpg",
    alto: 287,
    alt: "Manos recortando una tira de papel con tijeras",
    texto: <>Recorta una tira de papel.</>,
  },
  {
    imagen: "/joyas/medida/paso-2.jpg",
    alto: 287,
    alt: "Tira de papel envuelta alrededor de un dedo",
    texto: <>Envuélvela en tu dedo, sin apretar demasiado.</>,
  },
  {
    imagen: "/joyas/medida/paso-3.jpg",
    alto: 252,
    alt: "Marcando con un lápiz el punto donde la tira se superpone",
    texto: <>Marca con un lápiz donde la tira se superpone.</>,
  },
  {
    imagen: "/joyas/medida/paso-4.jpg",
    alto: 252,
    alt: "Tira de papel apoyada sobre una regla, desde el cero",
    texto: (
      <>
        Mide la tira con una regla,{" "}
        <strong className="font-medium">desde el 0 hasta tu marca</strong>.
      </>
    ),
  },
];

const claseMasMenos =
  "flex size-12 flex-none cursor-pointer items-center justify-center border border-tinta bg-papel text-2xl leading-none hover:bg-arena";

export default function Medidor() {
  const [metodo, setMetodo] = useState<Metodo>("tira");
  const [contornoTira, setContornoTira] = useState(54);
  const [diametro, setDiametro] = useState(17.2);
  const [guardada, setGuardada] = useState<number | null>(null);

  const contorno = metodo === "anillo" ? Math.PI * diametro : contornoTira;
  const {
    talla,
    europea,
    diametro: diametroFinal,
  } = tallaDesdeContorno(contorno);

  const cambiarTira = (v: number) => {
    setContornoTira(limitar(Number(v.toFixed(1)), 44, 74));
    setGuardada(null);
  };
  const cambiarDiametro = (v: number) => {
    setDiametro(limitar(Number(v.toFixed(1)), 14, 23.5));
    setGuardada(null);
  };
  const usarTalla = () => {
    guardarTalla(talla);
    setGuardada(talla);
  };

  const esTira = metodo === "tira";
  const valor = esTira ? contornoTira : diametro;

  return (
    <div className="mx-auto grid max-w-7xl items-start gap-x-16 gap-y-9 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-14 lg:pb-24">
      {/* Explicación, pasos y control */}
      <div className="flex flex-col gap-7 lg:gap-8">
        <div className="flex flex-col gap-3.5">
          <span className="etiqueta text-oro-profundo">
            Toma de medida virtual
          </span>
          <h1 className="font-display text-[clamp(36px,4.2vw,60px)] leading-[1.03] font-medium">
            Mide tu talla
          </h1>
          <p className="max-w-[30em] text-lg font-light text-texto">
            Solo necesitas una regla. Mide en milímetros, anota el número aquí y
            te decimos tu talla al instante.
          </p>
        </div>

        <div
          role="group"
          aria-label="Cómo quieres medir"
          className="grid grid-cols-2 gap-2"
        >
          {(
            [
              ["tira", "Tira de papel", "Mido mi dedo"],
              ["anillo", "Tengo un anillo", "Uno que me quede bien"],
            ] as const
          ).map(([v, titulo, detalle]) => (
            <button
              key={v}
              type="button"
              aria-pressed={metodo === v}
              onClick={() => {
                setMetodo(v);
                setGuardada(null);
              }}
              className={`flex min-h-16 cursor-pointer flex-col gap-0.5 border px-4 py-2.5 text-left ${
                metodo === v
                  ? "border-tinta bg-tinta text-marfil"
                  : "border-linea bg-papel hover:border-tinta"
              }`}
            >
              <strong className="text-base font-medium">{titulo}</strong>
              <span
                className={`text-[13.5px] ${metodo === v ? "text-[#d8d1c4]" : "text-texto"}`}
              >
                {detalle}
              </span>
            </button>
          ))}
        </div>

        {esTira ? (
          <ol className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {PASOS_TIRA.map((p, i) => (
              <li
                key={p.imagen}
                className="flex flex-col gap-2.5 border border-linea bg-papel p-1.5 pb-3 sm:p-2 sm:pb-3.5"
              >
                <Image
                  src={p.imagen}
                  alt={p.alt}
                  width={452}
                  height={p.alto}
                  sizes="(min-width: 1024px) 300px, 45vw"
                  className="aspect-[16/10] w-full object-cover"
                />
                <span className="flex gap-2 px-1 text-[14.5px] leading-snug sm:text-[15px]">
                  <span
                    aria-hidden="true"
                    className="font-display text-[22px] leading-none text-oro-profundo"
                  >
                    {i + 1}
                  </span>
                  <span>{p.texto}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="flex flex-wrap items-center gap-x-7 gap-y-5 border border-linea bg-papel px-5 py-5 sm:px-6">
            {/* Ilustración: el diámetro es la línea de borde a borde por dentro */}
            <svg
              aria-hidden="true"
              width="132"
              height="132"
              viewBox="0 0 132 132"
              className="flex-none"
            >
              <circle
                cx="66"
                cy="66"
                r="56"
                fill="none"
                stroke="#c9a45c"
                strokeWidth="16"
              />
              <line
                x1="18"
                y1="66"
                x2="114"
                y2="66"
                stroke="#1a1612"
                strokeWidth="1.5"
              />
              <path d="M18 66l7-5v10zM114 66l-7-5v10z" fill="#1a1612" />
            </svg>
            <p className="min-w-56 flex-1 text-[16.5px]">
              Toma un anillo que te quede bien y mide con una regla su{" "}
              <strong className="font-medium">diámetro interior</strong>: de
              borde interior a borde interior, pasando por el centro.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label
            htmlFor="ctl-medida"
            className="text-sm font-medium tracking-[0.1em] uppercase"
          >
            {esTira
              ? `Largo de tu tira · ${decimal(contornoTira)} mm (${decimal(contornoTira / 10)} cm)`
              : `Diámetro interior · ${decimal(diametro)} mm`}
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={
                esTira
                  ? "Reducir medio milímetro"
                  : "Reducir una décima de milímetro"
              }
              onClick={() =>
                esTira
                  ? cambiarTira(contornoTira - 0.5)
                  : cambiarDiametro(diametro - 0.1)
              }
              className={claseMasMenos}
            >
              −
            </button>
            <input
              id="ctl-medida"
              type="range"
              min={esTira ? 44 : 14}
              max={esTira ? 74 : 23.5}
              step={esTira ? 0.5 : 0.1}
              value={valor}
              onChange={(e) =>
                esTira
                  ? cambiarTira(Number(e.target.value))
                  : cambiarDiametro(Number(e.target.value))
              }
              className="h-11 min-w-0 flex-1"
            />
            <button
              type="button"
              aria-label={
                esTira
                  ? "Aumentar medio milímetro"
                  : "Aumentar una décima de milímetro"
              }
              onClick={() =>
                esTira
                  ? cambiarTira(contornoTira + 0.5)
                  : cambiarDiametro(diametro + 0.1)
              }
              className={claseMasMenos}
            >
              +
            </button>
          </div>
          <span className="text-[14.5px] text-texto">
            {esTira
              ? "1 cm son 10 mm: si tu tira mide 5,4 cm, deja el control en 54 mm."
              : "Mide con cuidado: de una talla a la siguiente hay apenas 0,3 mm de diámetro."}
          </span>
        </div>
      </div>

      {/* Resultado: en escritorio queda fijo a la derecha mientras se mide */}
      <div className="flex flex-col gap-6 lg:sticky lg:top-28">
        <div
          aria-live="polite"
          className="flex flex-col gap-6 bg-tinta px-6 py-7 text-marfil sm:px-8 sm:py-9"
        >
          <div className="flex flex-wrap items-end gap-x-9 gap-y-5">
            <div className="flex flex-col gap-1">
              <span className="etiqueta font-normal text-[#b9b2a6]">
                Tu talla
              </span>
              <span className="font-display text-[96px] leading-[0.9] text-oro-claro tabular-nums sm:text-[120px]">
                {talla}
              </span>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-5 gap-y-1.5 pb-2 text-base">
              <dt className="text-[#b9b2a6]">Diámetro interior</dt>
              <dd className="font-medium">{decimal(diametroFinal)} mm</dd>
              <dt className="text-[#b9b2a6]">Contorno</dt>
              <dd className="font-medium">{decimal(contorno)} mm</dd>
              <dt className="text-[#b9b2a6]">Talla europea</dt>
              <dd className="font-medium">{europea}</dd>
            </dl>
          </div>

          <div className="flex flex-col gap-3.5">
            <button
              type="button"
              onClick={usarTalla}
              className="min-h-14 cursor-pointer bg-oro-claro px-8 text-[15px] font-medium tracking-[0.14em] text-tinta uppercase hover:bg-marfil"
            >
              Usar talla {talla} en mi pedido
            </button>
            {guardada !== null && (
              <span
                role="status"
                className="text-[15.5px] font-medium text-oro-claro"
              >
                Talla {guardada} guardada: ya viene marcada en cada modelo.{" "}
                <Link
                  href="/#coleccion"
                  className="border-b border-oro-claro text-marfil"
                >
                  Ver la colección
                </Link>
              </span>
            )}
          </div>
        </div>

        <ul className="flex flex-col gap-2 text-[15.5px] text-texto">
          <li>Si quedas entre dos tallas, elige la mayor.</li>
          <li>
            Las argollas anchas se sienten más ajustadas que las delgadas de la
            misma talla.
          </li>
          <li>
            Mide con las manos a temperatura normal: con frío el dedo se achica.
          </li>
        </ul>
      </div>
    </div>
  );
}
