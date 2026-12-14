import { connection } from "next/server";
import { bd, bdConfigurada } from "@/lib/bd";

// Supabase (plan gratis) pausa la base tras una semana sin uso. Vercel llama a
// esta ruta una vez al día (vercel.json → crons) para que siga activa.
export async function GET() {
  await connection();
  if (!bdConfigurada) return Response.json({ ok: false, motivo: "sin base" });
  try {
    const [fila] = await bd()<
      { n: string }[]
    >`select count(*) as n from tienda.productos`;
    return Response.json({ ok: true, productos: Number(fila.n) });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
