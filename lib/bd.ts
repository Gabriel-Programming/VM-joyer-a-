import postgres from "postgres";

// Conexión de SOLO LECTURA a la base de Medusa en Supabase, para la tienda
// publicada sin servidor de Medusa. El rol "tienda_lectura" solo puede leer
// dos vistas del esquema "tienda" (productos y stock por talla): nada de
// clientes, pedidos ni usuarios. La cadena va en la variable de entorno
// CATALOGO_DB_URL (Vercel → Settings → Environment Variables), nunca en el código.
const url = process.env.CATALOGO_DB_URL;

export const bdConfigurada = Boolean(url);

let conexion: postgres.Sql | null = null;

export function bd(): postgres.Sql {
  if (!url) throw new Error("Falta CATALOGO_DB_URL");
  // Pooler de Supabase en modo transacción: sin sentencias preparadas.
  conexion ??= postgres(url, {
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    // Supabase exige SSL; una base de prueba en el propio computador, no.
    ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : "require",
  });
  return conexion;
}

export type FilaProducto = {
  handle: string;
  title: string;
  metadata: Record<string, unknown> | null;
  precio: string | number | null;
  precio_max: string | number | null;
};

export type FilaStock = {
  talla: string;
  precio: string | number | null;
  manage_inventory: boolean;
  disponibles: string | number;
};
