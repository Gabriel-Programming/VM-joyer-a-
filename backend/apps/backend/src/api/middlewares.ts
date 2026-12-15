import {
  configureStoreSearch,
  defineMiddlewares,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from '@medusajs/framework/http'

// Campos que nunca pueden ser negativos cuando se guardan desde el panel:
// precios (amount) y unidades en bodega.
const CAMPOS_NO_NEGATIVOS: Record<string, string> = {
  amount: 'El precio',
  stocked_quantity: 'El stock',
  reserved_quantity: 'Las unidades reservadas',
  incoming_quantity: 'Las unidades por llegar',
}

function buscarNegativo(valor: unknown): string | null {
  if (Array.isArray(valor)) {
    for (const item of valor) {
      const campo = buscarNegativo(item)
      if (campo) return campo
    }
    return null
  }
  if (valor && typeof valor === 'object') {
    for (const [clave, dato] of Object.entries(valor)) {
      const numero = typeof dato === 'string' ? Number(dato) : dato
      if (
        clave in CAMPOS_NO_NEGATIVOS &&
        typeof numero === 'number' &&
        Number.isFinite(numero) &&
        numero < 0
      ) {
        return clave
      }
      const campo = buscarNegativo(dato)
      if (campo) return campo
    }
  }
  return null
}

// Rechaza cualquier guardado del panel con un precio o stock negativo, venga de
// la ficha del producto, del editor masivo de precios, de las listas de precios
// o del inventario.
function sinNegativos(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const campo = buscarNegativo(req.body)
  if (campo) {
    res.status(400).json({
      type: 'invalid_data',
      message: `${CAMPOS_NO_NEGATIVOS[campo]} no puede ser negativo. Corrige el valor y vuelve a guardar.`,
    })
    return
  }
  next()
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ['POST'],
      matcher: '/admin/*',
      middlewares: [sinNegativos],
    },
  ],
})
