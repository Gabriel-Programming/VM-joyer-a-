"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  LINEA,
  MATERIAL,
  formatoPrecio,
  type Producto,
} from "@/lib/productos";
import { TALLA_MAX, TALLA_MIN, useTallaGuardada } from "@/lib/tallas";
import { WHATSAPP_TEXTO, WHATSAPP_URL } from "@/lib/contacto";
import { medusa, medusaConfigurado } from "@/lib/medusa";
import { useCarrito } from "./CarritoProvider";

const TALLAS = Array.from(
  { length: TALLA_MAX - TALLA_MIN + 1 },
  (_, i) => TALLA_MIN + i,
);

/** Variante de Medusa de cada talla: su id y las unidades listas en el taller. */
type Variantes = Record<number, { id: string; disponibles: number }>;
type EstadoStock = "cargando" | "ok" | "sin-conexion";

type RespuestaStock = {
  products: {
    variants: {
      id: string;
      inventory_quantity?: number;
      options: { value: string }[];
    }[];
  }[];
};

type Aviso = { tipo: "ok"; texto: string } | { tipo: "error" } | null;

export default function FichaAnillo({ producto }: { producto: Producto }) {
  const tallaGuardada = useTallaGuardada();
  const { agregar } = useCarrito();

  // Plata y oro se venden por unidad: el cliente elige uno o el par.
  // Las argollas de matrimonio (bicolor) siempre son el par, a precio fijo.
  const eligeCantidad = producto.venta === "a-eleccion";
  const conStock = producto.metal !== "bicolor";
  const [quierePar, setQuierePar] = useState(false);
  const esPar = producto.venta === "par" || (eligeCantidad && quierePar);

  const [tallaElegida1, setTalla1] = useState<number | null>(null);
  const [talla2, setTalla2] = useState<number | null>(null);
  const [variantes, setVariantes] = useState<Variantes>({});
  const [varianteUnica, setVarianteUnica] = useState<string | null>(null);
  const [estadoStock, setEstadoStock] = useState<EstadoStock>(
    medusaConfigurado ? "cargando" : "sin-conexion",
  );
  const [agregando, setAgregando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  // El stock se pide en vivo a Medusa cada vez que se abre la ficha: así nunca
  // se muestra una unidad que ya no está (adiós stock fantasma).
  useEffect(() => {
    if (!medusaConfigurado) return;
    let vigente = true;
    medusa<RespuestaStock>("/store/products", {
      query: {
        handle: producto.slug,
        fields: "variants.id,variants.options.value,+variants.inventory_quantity",
      },
    })
      .then(({ products }) => {
        if (!vigente) return;
        const lista = products[0]?.variants ?? [];
        const mapa: Variantes = {};
        for (const v of lista) {
          const talla = Number(v.options[0]?.value);
          if (Number.isInteger(talla)) {
            mapa[talla] = {
              id: v.id,
              disponibles: Math.max(0, v.inventory_quantity ?? 0),
            };
          }
        }
        setVariantes(mapa);
        // Argollas de matrimonio: una sola variante ("Par"); las tallas van en el pedido.
        setVarianteUnica(lista.length === 1 ? lista[0].id : null);
        setEstadoStock("ok");
      })
      .catch(() => {
        if (vigente) setEstadoStock("sin-conexion");
      });
    return () => {
      vigente = false;
    };
  }, [producto.slug]);

  // Si el cliente ya se midió, su talla viene preseleccionada en la primera.
  const talla1 = tallaElegida1 ?? tallaGuardada;
  const tallasListas = talla1 !== null && (!esPar || talla2 !== null);
  const disponiblesDe = (n: number) => variantes[n]?.disponibles ?? 0;

  const precioTotal =
    producto.precio === null
      ? null
      : eligeCantidad && quierePar
        ? producto.precio * 2
        : producto.precio;

  const detalleTallas = esPar
    ? `par en tallas ${talla1 ?? "?"} y ${talla2 ?? "?"}`
    : `talla ${talla1 ?? "?"}`;

  // Sin precio o sin conexión con la tienda, el pedido se hace por WhatsApp.
  const porWhatsApp = producto.precio === null || estadoStock === "sin-conexion";
  const mensajeWhatsApp = `Hola, quiero ${
    producto.precio === null ? "cotizar" : "pedir"
  } el ${producto.nombre} (${
    producto.metal === "bicolor" ? "argollas de matrimonio, " : ""
  }${MATERIAL[producto.metal].toLowerCase()}), ${detalleTallas}.`;

  const alAgregar = async () => {
    if (!tallasListas || talla1 === null) return;
    setAgregando(true);
    setAviso(null);
    try {
      if (!conStock) {
        if (!varianteUnica) throw new Error("sin variante");
        await agregar(varianteUnica, {
          detalle: esPar
            ? `Par · tallas ${talla1} y ${talla2}`
            : `Talla ${talla1}`,
        });
      } else {
        const v1 = variantes[talla1];
        const v2 = esPar && talla2 !== null ? variantes[talla2] : undefined;
        if (!v1 || (esPar && !v2)) throw new Error("sin variante");
        await agregar(v1.id);
        if (v2) await agregar(v2.id);
      }
      setAviso({
        tipo: "ok",
        texto: esPar
          ? `Par agregado (tallas ${talla1} y ${talla2}).`
          : `Talla ${talla1} agregada.`,
      });
    } catch {
      setAviso({ tipo: "error" });
    } finally {
      setAgregando(false);
    }
  };

  const colorMetal =
    producto.metal === "plata" ? "text-plata-profunda" : "text-oro-profundo";

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 pt-5 pb-16 sm:gap-8 sm:px-8 sm:pt-7 sm:pb-24">
      <nav aria-label="Ruta" className="flex flex-wrap gap-2 text-sm text-texto">
        <Link href="/" className="hover:text-oro-profundo">
          Inicio
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={
            producto.metal === "bicolor" ? "/#matrimonio" : `/#${producto.metal}`
          }
          className="hover:text-oro-profundo"
        >
          {LINEA[producto.metal]}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-tinta">{producto.nombre}</span>
      </nav>

      <div className="grid items-start gap-x-10 gap-y-9 md:grid-cols-2 lg:gap-x-18">
        {/* La galería con Swiper y el zoom con PhotoSwipe llegan en la fase 6 */}
        <Image
          src={producto.imagen}
          alt={producto.alt}
          width={producto.ancho}
          height={producto.alto}
          preload
          sizes="(min-width: 768px) 45vw, 90vw"
          className="aspect-[9/10] w-full object-cover md:sticky md:top-6"
        />

        <div className="flex flex-col gap-6.5">
          <div className="flex flex-col gap-3">
            <span className={`etiqueta ${colorMetal}`}>
              {producto.metal === "bicolor"
                ? `Argollas de matrimonio · ${MATERIAL.bicolor}`
                : MATERIAL[producto.metal]}
            </span>
            <h1 className="font-display text-[clamp(40px,4vw,56px)] leading-[1.04] font-medium">
              {producto.nombre}
            </h1>
            <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              {precioTotal === null ? (
                <span className="text-[26px] font-medium">Precio a confirmar</span>
              ) : (
                <span className="text-[28px] font-medium">
                  {formatoPrecio(precioTotal)}
                </span>
              )}
              <span className="text-[14.5px] text-texto">
                {producto.venta === "par"
                  ? "Por el par de argollas"
                  : eligeCantidad && quierePar
                    ? `El par · ${formatoPrecio(producto.precio ?? 0)} cada uno`
                    : "Precio final por unidad"}
              </span>
            </div>
          </div>

          {eligeCantidad && (
            <div className="flex flex-col gap-3 border-t border-linea pt-6">
              <span
                id="cantidad-rotulo"
                className="text-[15px] font-medium tracking-[0.08em] uppercase"
              >
                ¿Cuántos?
              </span>
              <div
                role="group"
                aria-labelledby="cantidad-rotulo"
                className="grid grid-cols-2 gap-2 sm:max-w-md"
              >
                {[
                  { par: false, texto: "Solo uno" },
                  { par: true, texto: "El par (2)" },
                ].map((o) => (
                  <button
                    key={o.texto}
                    type="button"
                    aria-pressed={quierePar === o.par}
                    onClick={() => {
                      setQuierePar(o.par);
                      setAviso(null);
                    }}
                    className={`min-h-12 cursor-pointer border text-[15px] ${
                      quierePar === o.par
                        ? "border-tinta bg-tinta text-marfil"
                        : "border-linea bg-papel hover:border-tinta"
                    }`}
                  >
                    {o.texto}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-5 border-t border-linea pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <span className="text-[15px] text-texto">
                {esPar
                  ? "Elige la talla de cada anillo del par."
                  : "Elige tu talla."}
              </span>
              <Link
                href="/medidor"
                className="inline-flex min-h-11 items-center border-b border-oro text-[15px] hover:text-oro-profundo"
              >
                ¿No conoces tu talla? Mídela en pantalla
              </Link>
            </div>

            <SelectorTalla
              id="talla-1"
              titulo={esPar ? "Primer anillo" : "Talla"}
              talla={talla1}
              onElegir={(n) => {
                setTalla1(n);
                setAviso(null);
              }}
              conStock={conStock}
              disponiblesDe={disponiblesDe}
            />
            {esPar && (
              <SelectorTalla
                id="talla-2"
                titulo="Segundo anillo"
                talla={talla2}
                onElegir={(n) => {
                  setTalla2(n);
                  setAviso(null);
                }}
                conStock={conStock}
                disponiblesDe={disponiblesDe}
              />
            )}

            {conStock && (
              <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-[13.5px] text-texto">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-tinta"
                  />
                  Con punto: lista para despacho
                </span>
                <span>Sin punto: se fabrica a pedido</span>
              </div>
            )}
          </div>

          {/* Disponibilidad de lo elegido */}
          <div
            aria-live="polite"
            className="flex flex-col gap-1 border border-linea bg-papel px-5 py-4.5"
          >
            {!conStock ? (
              <>
                <strong className="font-medium">Se fabrica a pedido</strong>
                <span className="text-[15px] text-texto">
                  {producto.precio === null
                    ? "Te confirmamos el precio y el plazo de fabricación por WhatsApp."
                    : "Lista en [PLAZO] días hábiles desde la confirmación del pago."}
                </span>
              </>
            ) : talla1 === null ? (
              <>
                <strong className="font-medium">Elige tu talla</strong>
                <span className="text-[15px] text-texto">
                  Verás al instante si está lista para despacho o si se fabrica
                  para ti.
                </span>
              </>
            ) : estadoStock === "cargando" ? (
              <span className="text-[15px] text-texto">
                Consultando disponibilidad en el taller…
              </span>
            ) : estadoStock === "sin-conexion" ? (
              <>
                <strong className="font-medium">Fabricación a pedido</strong>
                <span className="text-[15px] text-texto">
                  Te confirmamos disponibilidad y plazo por WhatsApp.
                </span>
              </>
            ) : (
              [talla1, ...(esPar && talla2 !== null ? [talla2] : [])].map(
                (t, i) => (
                  <EstadoTalla
                    key={`${i}-${t}`}
                    talla={t}
                    disponibles={disponiblesDe(t)}
                  />
                ),
              )
            )}
          </div>

          <div className="flex flex-col gap-3">
            {porWhatsApp ? (
              <a
                href={`${WHATSAPP_URL}?text=${encodeURIComponent(mensajeWhatsApp)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!tallasListas}
                onClick={(e) => {
                  if (!tallasListas) e.preventDefault();
                }}
                className={`inline-flex min-h-[58px] items-center justify-center px-8 text-[15px] font-medium tracking-[0.14em] uppercase ${
                  tallasListas
                    ? "bg-[#1f6b45] text-white hover:bg-[#17553a]"
                    : "cursor-not-allowed bg-linea text-texto"
                }`}
              >
                {producto.precio === null
                  ? "Cotizar por WhatsApp"
                  : "Pedir por WhatsApp"}
              </a>
            ) : (
              <button
                type="button"
                onClick={alAgregar}
                disabled={!tallasListas || agregando || estadoStock !== "ok"}
                className="min-h-[58px] cursor-pointer bg-tinta px-8 text-[15px] font-medium tracking-[0.14em] text-marfil uppercase hover:bg-oro-profundo disabled:cursor-not-allowed disabled:bg-linea disabled:text-texto"
              >
                {agregando
                  ? "Agregando…"
                  : esPar
                    ? "Agregar el par al carrito"
                    : "Agregar al carrito"}
              </button>
            )}

            {!tallasListas && (
              <p className="text-[14.5px] text-texto">
                {esPar
                  ? "Elige las dos tallas para continuar."
                  : "Elige tu talla para continuar."}
              </p>
            )}

            {aviso?.tipo === "ok" && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-tinta px-5 py-3.5 text-[15px] text-marfil"
              >
                <span>{aviso.texto}</span>
                <Link href="/carrito" className="border-b border-oro-claro text-oro-claro">
                  Ver carrito
                </Link>
              </div>
            )}
            {aviso?.tipo === "error" && (
              <p role="alert" className="text-[15px] text-[#9a4a12]">
                No pudimos agregarlo al carrito. Intenta de nuevo en un momento.
              </p>
            )}
          </div>

          <dl className="grid grid-cols-[minmax(110px,150px)_1fr] gap-x-3 gap-y-2.5 border-t border-linea pt-5 text-[15.5px] text-texto">
            <dt className="font-medium text-tinta">Región Metropolitana</dt>
            <dd>Entrega presencial coordinada o envío.</dd>
            <dt className="font-medium text-tinta">Regiones</dt>
            <dd>Starken, Blue Express o Chilexpress.</dd>
            <dt className="font-medium text-tinta">Medios de pago</dt>
            <dd>Transferencia bancaria, débito, crédito o efectivo.</dd>
            {producto.metal === "bicolor" && (
              <>
                <dt className="font-medium text-tinta">Presentación</dt>
                <dd>Caja y grabado según condiciones del pedido.</dd>
              </>
            )}
            <dt className="font-medium text-tinta">Consultas</dt>
            <dd>WhatsApp {WHATSAPP_TEXTO}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

function SelectorTalla({
  id,
  titulo,
  talla,
  onElegir,
  conStock,
  disponiblesDe,
}: {
  id: string;
  titulo: string;
  talla: number | null;
  onElegir: (n: number) => void;
  conStock: boolean;
  disponiblesDe: (n: number) => number;
}) {
  return (
    <div className="flex flex-col gap-3">
      <span
        id={`${id}-rotulo`}
        className="text-[15px] font-medium tracking-[0.08em] uppercase"
      >
        {titulo} · {talla ?? "sin elegir"}
      </span>
      <div
        role="group"
        aria-labelledby={`${id}-rotulo`}
        className="flex flex-wrap gap-2"
      >
        {TALLAS.map((n) => {
          const elegida = n === talla;
          const lista = conStock && disponiblesDe(n) > 0;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={elegida}
              aria-label={
                conStock
                  ? `Talla ${n}, ${lista ? "lista para despacho" : "se fabrica a pedido"}`
                  : `Talla ${n}`
              }
              onClick={() => onElegir(n)}
              className={`flex size-13.5 cursor-pointer flex-col items-center justify-center gap-0.5 border text-base ${
                elegida
                  ? "border-tinta bg-tinta text-marfil"
                  : "border-linea bg-papel hover:border-tinta"
              }`}
            >
              <span>{n}</span>
              {conStock && (
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${
                    lista
                      ? elegida
                        ? "bg-marfil"
                        : "bg-tinta"
                      : "bg-transparent"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EstadoTalla({
  talla,
  disponibles,
}: {
  talla: number;
  disponibles: number;
}) {
  return disponibles > 0 ? (
    <span className="text-[15px] text-texto">
      <strong className="font-medium text-[#1d4e6b]">
        Talla {talla} · lista para despacho.
      </strong>{" "}
      {disponibles === 1 ? "Queda 1 unidad" : `Quedan ${disponibles} unidades`}{" "}
      en el taller.
    </span>
  ) : (
    <span className="text-[15px] text-texto">
      <strong className="font-medium text-[#9a4a12]">
        Talla {talla} · se fabrica a pedido.
      </strong>{" "}
      {/* PENDIENTE: plazo de fabricación que confirme el cliente */}
      Lista en [PLAZO] días hábiles desde la confirmación del pago.
    </span>
  );
}
