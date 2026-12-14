import Image from "next/image";
import Link from "next/link";

const categorias = [
  {
    titulo: "Argollas de matrimonio",
    detalle: "70 modelos en plata con oro · precio por el par",
    href: "/#matrimonio",
    imagen: "/joyas/catalogo/matrimonio-62.jpg",
    alt: "Par de argollas de matrimonio en plata 950 con lámina de oro",
  },
  {
    titulo: "Plata 950",
    detalle: "49 modelos · una o el par",
    href: "/#plata",
    imagen: "/joyas/plata-m46.jpg",
    alt: "Par de argollas de plata con franja texturada y circones",
  },
  {
    titulo: "Oro 18 kilates",
    detalle: "23 modelos · una o el par",
    href: "/#oro",
    imagen: "/joyas/oro-o12.jpg",
    alt: "Argollas de oro 18 kilates con hilera de circones",
  },
];

export default function Categorias() {
  return (
    <section
      id="categorias"
      className="mx-auto flex max-w-7xl flex-col gap-9 px-5 pt-16 pb-16 sm:px-8 lg:gap-12 lg:pt-26 lg:pb-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h2 className="titulo-seccion">Una joya para cada promesa</h2>
        <p className="max-w-[26em] font-light text-texto">
          142 modelos en plata 950, oro 18 kilates y plata con oro, todos
          fabricados en el taller.
        </p>
      </div>

      <ul className="grid gap-x-6 gap-y-8 md:grid-cols-3">
        {categorias.map((c) => (
          <li key={c.titulo}>
            <Link href={c.href} className="group flex flex-col gap-4.5">
              <Image
                src={c.imagen}
                alt={c.alt}
                width={640}
                height={800}
                sizes="(min-width: 768px) 30vw, 90vw"
                className="aspect-[4/3] w-full object-cover md:aspect-[4/5]"
              />
              <span className="flex items-baseline justify-between gap-4 border-b border-linea pb-3.5 group-hover:border-oro">
                <span className="flex flex-col gap-1">
                  <span className="font-display text-[26px] leading-tight sm:text-3xl">
                    {c.titulo}
                  </span>
                  <span className="text-[14.5px] text-texto">{c.detalle}</span>
                </span>
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="flex-none"
                >
                  <path d="M4 12h16" />
                  <path d="M14 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
