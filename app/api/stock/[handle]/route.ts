import { connection } from "next/server";
import { bd, bdConfigurada, type FilaStock } from "@/lib/bd";

// Stock por talla en vivo, leído de la base de Medusa (solo lectura). Lo usa la
// ficha cuando la tienda no tiene servidor de Medusa (la página publicada).
export async function GET(
  _peticion: Request,
  { params }: RouteContext<"/api/stock/[handle]">,
) {
  await connection(); // siempre al momento: nada de stock guardado en caché
  const { handle } = await params;
  if (!bdConfigurada) {
    return Response.json({ error: "sin base" }, { status: 503 });
  }
  try {
    const filas = await bd()<FilaStock[]>`
      select talla, manage_inventory, disponibles, precio
      from tienda.stock where handle = ${handle}
    `;
    return Response.json(
      {
        tallas: filas.map((f) => ({
          talla: Number(f.talla),
          disponibles: f.manage_inventory
            ? Math.max(0, Number(f.disponibles))
            : 0,
          // Cada talla puede tener su propio precio (null = sin precio).
          precio: Number(f.precio) > 0 ? Number(f.precio) : null,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "sin conexión" }, { status: 503 });
  }
}
