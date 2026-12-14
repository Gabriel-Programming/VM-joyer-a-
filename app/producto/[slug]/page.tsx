import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import FichaAnillo from "@/components/FichaAnillo";
import ModelosSimilares from "@/components/ModelosSimilares";
import Footer from "@/components/Footer";
import { MATERIAL } from "@/lib/productos";
import { obtenerCatalogo, obtenerProducto } from "@/lib/catalogo";

type Props = { params: Promise<{ slug: string }> };

// Una página estática por cada producto del catálogo.
export async function generateStaticParams() {
  return (await obtenerCatalogo()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const producto = await obtenerProducto(slug);
  if (!producto) return {};
  return {
    title: `${
      producto.metal === "bicolor" ? "Argollas de matrimonio " : ""
    }${producto.nombre} · ${MATERIAL[producto.metal]} · VM Joyería SpA`,
    description: producto.alt,
  };
}

export default async function PaginaProducto({ params }: Props) {
  const { slug } = await params;
  const catalogo = await obtenerCatalogo();
  const producto = catalogo.find((p) => p.slug === slug);
  if (!producto) notFound();

  // Hasta 12 modelos de la misma línea, empezando por los que siguen a este
  // en el catálogo (así cada ficha muestra otros distintos).
  const linea = catalogo.filter((p) => p.metal === producto.metal);
  const i = linea.findIndex((p) => p.slug === slug);
  const similares = [...linea.slice(i + 1), ...linea.slice(0, i)].slice(0, 12);

  return (
    <>
      <Header />
      <main className="flex-1">
        <FichaAnillo producto={producto} />
        <ModelosSimilares
          titulo={
            producto.metal === "bicolor"
              ? "Más argollas de matrimonio"
              : "Más modelos de esta línea"
          }
          metal={producto.metal}
          productos={similares}
        />
      </main>
      <Footer />
    </>
  );
}
