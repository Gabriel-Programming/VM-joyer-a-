"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LINEA, MATERIAL, formatoPrecio, type Producto } from "@/lib/productos";
import { TALLA_MAX, TALLA_MIN, useTallaGuardada } from "@/lib/tallas";
import { WHATSAPP_TEXTO, WHATSAPP_URL } from "@/lib/contacto";
import { medusa, medusaConfigurado, obtenerRegionChile } from "@/lib/medusa";
import { useCarrito } from "./CarritoProvider";
import GaleriaZoom from "./GaleriaZoom";

const TALLAS = Array.from(
  { length: TALLA_MAX - TALLA_MIN + 1 },
  (_, i) => TALLA_MIN + i,
);

/**
 * Cada talla: su variante de Medusa, las unidades listas en el taller y su
 * precio (cada talla puede tener el suyo; null = sin precio propio).
 */
type Variantes = Record<
  number,
  { id: string; disponibles: number; precio: number | null }
>;
type EstadoStock = "cargando" | "ok" | "sin-conexion";

type RespuestaStock = {
  products: {
    variants: {
      id: string;
      inventory_quantity?: number;
      calculated_price?: { calculated_amount?: number | null } | null;
      options: { value: string }[];
    }[];
  }[];
};

type Aviso = { tipo: "ok"; texto: string } | { tipo: "error" } | null;

function precioPositivo(valor: unknown): number | null {
  const n = Number(valor);
  return valor != null && Number.isFinite(n) && n > 0 ? n : null;
}

export default function FichaAnillo({ producto }: { producto: Producto }) {
  const tallaGuardada = useTallaGuardada();
  const { agregar } = useCarrito();

  // Todo se vende por unidad: el cliente elige uno o el par (el par cuesta el
  // doble y pide una talla para cada anillo).
  const [esPar, setEsPar] = useState(false);

  const [tallaElegida1, setTalla1] = useState<number | null>(null);
  const [talla2, setTalla2] = useState<number | null>(null);
  const [variantes, setVariantes] = useState<Variantes>({});
  const [estadoStock, setEstadoStock] = useState<EstadoStock>("cargando");
  const [agregando, setAgregando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  // El stock se pide en vivo a Medusa cada vez que se abre la ficha: así nunca
  // se muestra una unidad que ya no está (adiós stock fantasma).
  useEffect(() => {
    let vigente = true;
    // Sin servidor de Medusa (la página publicada), el stock se lee de la base
    // de Medusa en solo lectura: misma información, pero el pedido va por WhatsApp.
    if (!medusaConfigurado) {
      fetch(`/api/stock/${encodeURIComponent(producto.slug)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then(
          (datos: {
            tallas: {
              talla: number;
              disponibles: number;
              precio?: number | null;
            }[];
          }) => {
            if (!vigente) return;
            const mapa: Variantes = {};
            for (const t of datos.tallas) {
              if (Number.isInteger(t.talla)) {
                mapa[t.talla] = {
                  id: "",
                  disponibles: t.disponibles,
                  precio: precioPositivo(t.precio),
                };
              }
            }
            setVariantes(mapa);
            setEstadoStock("ok");
          },
        )
        .catch(() => {
          if (vigente) setEstadoStock("sin-conexion");
        });
      return () => {
        vigente = false;
      };
    }
    obtenerRegionChile()
      .then((region_id) =>
        medusa<RespuestaStock>("/store/products", {
          query: {
            handle: producto.slug,
            region_id,
            fields:
              "variants.id,variants.options.value,+variants.inventory_quantity,*variants.calculated_price",
          },
        }),
      )
      .then(({ products }) => {
        if (!vigente) return;
        const mapa: Variantes = {};
        for (const v of products[0]?.variants ?? []) {
          const talla = Number(v.options[0]?.value);
          if (Number.isInteger(talla)) {
            mapa[talla] = {
              id: v.id,
              disponibles: Math.max(0, v.inventory_quantity ?? 0),
              precio: precioPositivo(v.calculated_price?.calculated_amount),
            };
          }
        }
        setVariantes(mapa);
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

  // Precio de cada talla, en vivo desde el panel. Mientras carga (o si una talla
  // no tiene precio propio) se usa el precio del catálogo.
  const precioDe = (n: number) => variantes[n]?.precio ?? producto.precio;
  const preciosVivos = Object.values(variantes)
    .map((v) => v.precio)
    .filter((v): v is number => v !== null);
  const precioMin = preciosVivos.length
    ? Math.min(...preciosVivos)
    : producto.precio;
  const precioMax = preciosVivos.length
    ? Math.max(...preciosVivos)
    : (producto.precioHasta ?? producto.precio);
  const sinPrecio = precioMin === null;
  const variosPrecios = precioMin !== null && precioMax !== precioMin;
  const precio1 = talla1 !== null ? precioDe(talla1) : null;
  const precio2 = esPar && talla2 !== null ? precioDe(talla2) : null;

  // Total que se muestra: el de las tallas elegidas; si falta elegir y las
  // tallas no cuestan lo mismo, "desde" con la más barata.
  const precioTotal =
    precioMin === null
      ? null
      : (precio1 ?? precioMin) + (esPar ? (precio2 ?? precioMin) : 0);
  const esDesde = variosPrecios && !tallasListas;
  const notaPrecio = sinPrecio
    ? "Por unidad · el par cuesta el doble"
    : esPar
      ? precio1 !== null && precio2 !== null && precio1 !== precio2
        ? `Talla ${talla1}: ${formatoPrecio(precio1)} + talla ${talla2}: ${formatoPrecio(precio2)}`
        : !variosPrecios || (precio1 !== null && precio2 !== null)
          ? `El par · ${formatoPrecio(precio1 ?? precioMin)} cada uno`
          : "El par · suma el precio de cada talla"
      : variosPrecios && talla1 === null
        ? "Según la talla · precio final por unidad"
        : "Precio final por unidad";

  const detalleTallas = esPar
    ? `par en tallas ${talla1 ?? "?"} y ${talla2 ?? "?"}`
    : `talla ${talla1 ?? "?"}`;

  const descripcionModelo = `${producto.nombre} (${
    producto.metal === "bicolor" ? "argollas de matrimonio, " : ""
  }${MATERIAL[producto.metal].toLowerCase()})`;
  // Sin precio se cotiza por WhatsApp; con precio, WhatsApp queda para consultas.
  const mensajeWhatsApp = sinPrecio
    ? `Hola, quiero cotizar el ${descripcionModelo}, ${detalleTallas}.`
    : `Hola, tengo una consulta sobre el ${descripcionModelo}${
        talla1 !== null ? `, ${detalleTallas}` : ""
      }.`;

  // Con servidor de Medusa cada talla necesita su variante (llega con el stock);
  // sin él, el carrito vive en el navegador y no depende de la conexión.
  const puedeAgregar =
    !sinPrecio &&
    tallasListas &&
    !agregando &&
    (!medusaConfigurado || estadoStock === "ok");

  const alAgregar = async () => {
    if (!tallasListas || talla1 === null || sinPrecio) return;
    setAgregando(true);
    setAviso(null);
    try {
      const tallas = esPar && talla2 !== null ? [talla1, talla2] : [talla1];
      if (medusaConfigurado && tallas.some((t) => !variantes[t]?.id)) {
        throw new Error("sin variante");
      }
      for (const t of tallas) {
        const precio = precioDe(t);
        if (precio === null) throw new Error("sin precio");
        await agregar({
          variantId: variantes[t]?.id || undefined,
          slug: producto.slug,
          titulo: producto.nombre,
          talla: `Talla ${t}`,
          imagen: producto.imagen,
          precio,
        });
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
      <nav
        aria-label="Ruta"
        className="flex flex-wrap gap-2 text-sm text-texto"
      >
        <Link href="/" className="hover:text-oro-profundo">
          Inicio
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={
            producto.metal === "bicolor"
              ? "/#matrimonio"
              : `/#${producto.metal}`
          }
          className="hover:text-oro-profundo"
        >
          {LINEA[producto.metal]}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-tinta">{producto.nombre}</span>
      </nav>

      <div className="grid items-start gap-x-10 gap-y-9 md:grid-cols-2 lg:gap-x-18">
        <GaleriaZoom
          fotos={[
            {
              src: producto.imagen,
              ancho: producto.ancho,
              alto: producto.alto,
              alt: producto.alt,
            },
          ]}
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
                <span className="text-[26px] font-medium">
                  Precio a confirmar
                </span>
              ) : (
                <span className="text-[28px] font-medium">
                  {esDesde && (
                    <span className="text-[20px] font-normal text-texto">
                      Desde{" "}
                    </span>
                  )}
                  {formatoPrecio(precioTotal)}
                </span>
              )}
              <span className="text-[14.5px] text-texto">{notaPrecio}</span>
            </div>
          </div>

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
                  aria-pressed={esPar === o.par}
                  onClick={() => {
                    setEsPar(o.par);
                    setAviso(null);
                  }}
                  className={`min-h-12 cursor-pointer border text-[15px] ${
                    esPar === o.par
                      ? "border-tinta bg-tinta text-marfil"
                      : "border-linea bg-papel hover:border-tinta"
                  }`}
                >
                  {o.texto}
                </button>
              ))}
            </div>
          </div>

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
                ¿No conoces tu talla? Mídela aquí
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
                disponiblesDe={disponiblesDe}
              />
            )}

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
          </div>

          {/* Disponibilidad de lo elegido */}
          <div
            aria-live="polite"
            className="flex flex-col gap-1 border border-linea bg-papel px-5 py-4.5"
          >
            {talla1 === null ? (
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
            ) : estadoStock === "sin-conexion" || sinPrecio ? (
              <>
                <strong className="font-medium">Fabricación a pedido</strong>
                <span className="text-[15px] text-texto">
                  {sinPrecio
                    ? "Te confirmamos el precio, la disponibilidad y el plazo por WhatsApp."
                    : "Te confirmamos disponibilidad y plazo por WhatsApp."}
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
            {sinPrecio ? (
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
                Cotizar por WhatsApp
              </a>
            ) : (
              <>
                <button
                  type="button"
                  onClick={alAgregar}
                  disabled={!puedeAgregar}
                  className="min-h-[58px] cursor-pointer bg-tinta px-8 text-[15px] font-medium tracking-[0.14em] text-marfil uppercase hover:bg-oro-profundo disabled:cursor-not-allowed disabled:bg-linea disabled:text-texto"
                >
                  {agregando
                    ? "Agregando…"
                    : esPar
                      ? "Agregar el par al carrito"
                      : "Agregar al carrito"}
                </button>
                <a
                  href={`${WHATSAPP_URL}?text=${encodeURIComponent(mensajeWhatsApp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[54px] items-center justify-center border border-[#1f6b45] px-8 text-[15px] font-medium tracking-[0.14em] text-[#1f6b45] uppercase hover:bg-[#1f6b45] hover:text-white"
                >
                  Consultar por WhatsApp
                </a>
              </>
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
                <Link
                  href="/carrito"
                  className="border-b border-oro-claro text-oro-claro"
                >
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
  disponiblesDe,
}: {
  id: string;
  titulo: string;
  talla: number | null;
  onElegir: (n: number) => void;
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
          const lista = disponiblesDe(n) > 0;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={elegida}
              aria-label={`Talla ${n}, ${lista ? "lista para despacho" : "se fabrica a pedido"}`}
              onClick={() => onElegir(n)}
              className={`flex size-13.5 cursor-pointer flex-col items-center justify-center gap-0.5 border text-base ${
                elegida
                  ? "border-tinta bg-tinta text-marfil"
                  : "border-linea bg-papel hover:border-tinta"
              }`}
            >
              <span>{n}</span>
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
