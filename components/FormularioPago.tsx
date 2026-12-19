"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatoPrecio } from "@/lib/productos";
import { WHATSAPP_URL } from "@/lib/contacto";
import { formatearRut, rutValido } from "@/lib/rut";
import { COMUNAS_RM } from "@/lib/comunas";
import type { Carrito, LineaCarrito } from "./CarritoProvider";

type Campo = "nombre" | "apellido" | "direccion" | "comuna" | "ciudad" | "rut" | "telefono";
type Datos = Record<Campo, string>;
type Errores = Partial<Record<Campo, string>>;

const VACIO: Datos = {
  nombre: "",
  apellido: "",
  direccion: "",
  comuna: "",
  ciudad: "",
  rut: "",
  telefono: "",
};

const CAMPOS: {
  campo: Campo;
  rotulo: string;
  autoComplete: string;
  placeholder?: string;
  ancho?: "completo";
}[] = [
  { campo: "nombre", rotulo: "Nombre", autoComplete: "given-name" },
  { campo: "apellido", rotulo: "Apellido", autoComplete: "family-name" },
  {
    campo: "direccion",
    rotulo: "Dirección",
    autoComplete: "street-address",
    placeholder: "Calle, número y depto. o casa",
    ancho: "completo",
  },
  { campo: "comuna", rotulo: "Comuna", autoComplete: "address-level3" },
  {
    campo: "ciudad",
    rotulo: "Ciudad",
    autoComplete: "address-level2",
    placeholder: "Ej: Santiago",
  },
  {
    campo: "rut",
    rotulo: "RUT",
    autoComplete: "off",
    placeholder: "12.345.678-5",
  },
  {
    campo: "telefono",
    rotulo: "Teléfono",
    autoComplete: "tel-national",
    placeholder: "912345678",
  },
];

/** Solo números y como máximo 9 (si pegan +56 9..., se quita el 56). */
function soloTelefono(valor: string): string {
  let digitos = valor.replace(/\D/g, "");
  if (digitos.length > 9 && digitos.startsWith("56")) digitos = digitos.slice(2);
  return digitos.slice(0, 9);
}

function validar(d: Datos): Errores {
  const errores: Errores = {};
  for (const { campo, rotulo } of CAMPOS) {
    if (!d[campo].trim()) {
      errores[campo] = `Escribe tu ${campo === "rut" ? rotulo : rotulo.toLowerCase()}.`;
    }
  }
  if (d.rut.trim() && !rutValido(d.rut)) {
    errores.rut = "El RUT no es válido. Revisa los números y el dígito verificador.";
  }
  if (d.telefono && !/^\d{9}$/.test(d.telefono)) {
    errores.telefono = "El teléfono debe tener 9 dígitos, por ejemplo 912345678.";
  }
  return errores;
}

function descripcion(l: LineaCarrito): string {
  return l.detalle ?? l.talla;
}

function mensajePedido(carrito: Carrito, d: Datos): string {
  return [
    "Hola, quiero hacer este pedido:",
    ...carrito.lineas.map(
      (l) =>
        `- ${l.titulo}, ${descripcion(l).toLowerCase()}${
          l.cantidad > 1 ? ` (x${l.cantidad})` : ""
        }: ${formatoPrecio(l.precio * l.cantidad)}`,
    ),
    `Total: ${formatoPrecio(carrito.total)}`,
    "",
    "Mis datos:",
    `Nombre: ${d.nombre.trim()} ${d.apellido.trim()}`,
    `RUT: ${formatearRut(d.rut)}`,
    `Teléfono: +56 ${d.telefono}`,
    `Dirección: ${d.direccion.trim()}`,
    `Comuna: ${d.comuna.trim()}`,
    `Ciudad: ${d.ciudad.trim()}`,
    "Método de pago: falta confirmar",
  ].join("\n");
}

export default function FormularioPago({
  abierto,
  carrito,
  onCerrar,
  onVaciar,
}: {
  abierto: boolean;
  carrito: Carrito;
  onCerrar: () => void;
  onVaciar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const prefijo = useId();
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [enlace, setEnlace] = useState<string | null>(null);

  // Abre y cierra la ventana nativa (bloquea el fondo y se cierra con Esc).
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  const cambiar = (campo: Campo, valor: string) => {
    setDatos((d) => ({
      ...d,
      [campo]:
        campo === "rut" ? formatearRut(valor) : campo === "telefono" ? soloTelefono(valor) : valor,
    }));
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const alEnviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const encontrados = validar(datos);
    setErrores(encontrados);
    const primero = CAMPOS.find((c) => encontrados[c.campo]);
    if (primero) {
      document.getElementById(`${prefijo}-${primero.campo}`)?.focus();
      return;
    }
    const url = `${WHATSAPP_URL}?text=${encodeURIComponent(mensajePedido(carrito, datos))}`;
    setEnlace(url);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const cerrar = () => {
    setEnlace(null);
    onCerrar();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${prefijo}-titulo`}
      onClose={cerrar}
      className="m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-2xl overflow-y-auto bg-marfil p-0 text-tinta backdrop:bg-tinta/55"
    >
      <div className="flex flex-col gap-6 px-5 py-6 sm:px-9 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <h2
            id={`${prefijo}-titulo`}
            className="font-display text-[clamp(30px,4vw,40px)] leading-tight font-medium"
          >
            {enlace ? "¡Pedido listo!" : "Datos para tu pedido"}
          </h2>
          <button
            type="button"
            onClick={cerrar}
            aria-label="Cerrar"
            className="-mr-2 flex size-11 flex-none cursor-pointer items-center justify-center text-2xl hover:text-oro-profundo"
          >
            ×
          </button>
        </div>

        {enlace ? (
          <div className="flex flex-col gap-5">
            <p className="text-[16px] text-texto">
              Te abrimos WhatsApp con tu pedido y tus datos ya escritos. Solo presiona{" "}
              <strong className="font-medium text-tinta">Enviar</strong> y te confirmamos
              disponibilidad, medio de pago y entrega.
            </p>
            <a
              href={enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[54px] items-center justify-center bg-[#1f6b45] px-5 text-center text-[15px] font-medium tracking-[0.1em] text-white uppercase hover:bg-[#17553a] sm:px-8 sm:tracking-[0.14em]"
            >
              Abrir WhatsApp de nuevo
            </a>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  cerrar();
                  onVaciar();
                }}
                className="min-h-11 cursor-pointer border-b border-oro text-[15px] hover:text-oro-profundo"
              >
                Ya lo envié: vaciar el carrito
              </button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={alEnviar} className="flex flex-col gap-6">
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              {CAMPOS.map(({ campo, rotulo, autoComplete, placeholder, ancho }) => {
                const id = `${prefijo}-${campo}`;
                const error = errores[campo];
                const entrada = (
                  <input
                    id={id}
                    name={campo}
                    type={campo === "telefono" ? "tel" : "text"}
                    value={datos[campo]}
                    onChange={(e) => cambiar(campo, e.target.value)}
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    list={campo === "comuna" ? `${prefijo}-comunas` : undefined}
                    inputMode={
                      campo === "telefono" ? "numeric" : campo === "rut" ? "text" : undefined
                    }
                    maxLength={campo === "rut" ? 12 : campo === "telefono" ? 20 : 120}
                    pattern={campo === "telefono" ? "[0-9]{9}" : undefined}
                    required
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={`min-h-12 w-full min-w-0 border bg-papel px-3.5 text-[16px] outline-none focus:border-tinta ${
                      error ? "border-[#9a4a12]" : "border-linea"
                    }`}
                  />
                );
                return (
                  <div
                    key={campo}
                    className={`flex flex-col gap-1.5 ${
                      ancho === "completo" ? "sm:col-span-2" : ""
                    }`}
                  >
                    <label htmlFor={id} className="text-[15px] font-medium">
                      {rotulo}
                    </label>
                    {campo === "telefono" ? (
                      <div className="flex">
                        <span
                          aria-hidden="true"
                          className="flex min-h-12 items-center border border-r-0 border-linea bg-linea/40 px-3.5 text-[16px] text-texto"
                        >
                          +56
                        </span>
                        {entrada}
                      </div>
                    ) : (
                      entrada
                    )}
                    {error && (
                      <span id={`${id}-error`} className="text-[14px] text-[#9a4a12]">
                        {error}
                      </span>
                    )}
                  </div>
                );
              })}
              <datalist id={`${prefijo}-comunas`}>
                {COMUNAS_RM.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor={`${prefijo}-pago`} className="text-[15px] font-medium">
                  Método de pago
                </label>
                <select
                  id={`${prefijo}-pago`}
                  disabled
                  defaultValue="pendiente"
                  aria-describedby={`${prefijo}-pago-nota`}
                  className="min-h-12 cursor-not-allowed border border-linea bg-linea/40 px-3.5 text-[16px] text-texto"
                >
                  <option value="pendiente">Falta confirmar</option>
                </select>
                <span id={`${prefijo}-pago-nota`} className="text-[14px] text-texto">
                  Te confirmamos el medio de pago por WhatsApp: transferencia, débito, crédito o
                  efectivo.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-linea pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-baseline gap-4">
                <span className="etiqueta font-normal text-texto">Total</span>
                <span className="font-display text-4xl leading-none tabular-nums">
                  {formatoPrecio(carrito.total)}
                </span>
              </div>
              <button
                type="submit"
                className="min-h-[56px] cursor-pointer bg-[#1f6b45] px-7 text-[15px] font-medium tracking-[0.12em] text-white uppercase hover:bg-[#17553a]"
              >
                Confirmar por WhatsApp
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
