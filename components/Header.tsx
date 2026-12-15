import Image from "next/image";
import Link from "next/link";
import BotonCarrito from "./BotonCarrito";
import MenuMovil from "./MenuMovil";

const enlaces = [
  { href: "/#matrimonio", texto: "Matrimonio" },
  { href: "/#plata", texto: "Plata 950" },
  { href: "/#oro", texto: "Oro 18K" },
  { href: "/medidor", texto: "Mide tu talla", destacado: true },
];

export default function Header() {
  return (
    <>
      <p className="bg-tinta px-5 py-2.5 text-center text-[13px] tracking-[0.08em] text-marfil">
        Fabricación a pedido · Despachos a regiones
        {/* El detalle de los couriers solo cabe en pantallas anchas */}
        <span className="hidden md:inline">
          {" "}
          por Starken, Blue Express y Chilexpress
        </span>
      </p>

      {/* sticky: la cabecera queda fija arriba al bajar; el menú móvil se despliega justo debajo */}
      <header className="sticky top-0 z-40 border-b border-linea bg-marfil/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-x-4 px-4 py-2.5 min-[360px]:px-5 sm:px-8 lg:gap-x-8 lg:py-3.5">
          <Link href="/" className="flex items-center gap-2 min-[360px]:gap-2.5 sm:gap-3">
            <Image
              src="/logo-emblema.png"
              alt="Emblema de VM Joyería SpA"
              width={60}
              height={60}
              className="size-10 rounded-full mix-blend-multiply min-[360px]:size-12 sm:size-15"
            />
            <span className="flex flex-col">
              <span className="font-display text-[19px] leading-none min-[360px]:text-[21px] font-semibold tracking-[0.01em] whitespace-nowrap min-[400px]:text-2xl sm:text-[28px]">
                VM Joyería SpA
              </span>
              <span className="text-[9.5px] tracking-[0.22em] whitespace-nowrap text-oro-profundo uppercase max-[359px]:hidden sm:text-[10.5px] sm:tracking-[0.26em]">
                Elegancia que perdura
              </span>
            </span>
          </Link>

          {/* Navegación de escritorio; en teléfono y tablet va en MenuMovil */}
          <nav
            aria-label="Principal"
            className="hidden gap-x-7 text-[15px] tracking-[0.04em] lg:flex"
          >
            {enlaces.map((e) => (
              <Link
                key={e.texto}
                href={e.href}
                className={`py-3 hover:text-oro-profundo ${
                  e.destacado ? "border-b border-oro" : ""
                }`}
              >
                {e.texto}
              </Link>
            ))}
          </nav>

          <div className="flex items-center">
            <BotonCarrito />
            <MenuMovil enlaces={enlaces} />
          </div>
        </div>
      </header>
    </>
  );
}
