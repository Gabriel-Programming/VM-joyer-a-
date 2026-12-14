/**
 * Pone precio a las tallas que todavía no tienen precio en pesos chilenos,
 * con el precio por unidad de catalogo-vm.json (los de los catálogos PDF).
 *
 *   npx medusa exec ./src/scripts/completar-precios.ts
 *
 * Solo completa lo que falta: NO cambia precios que ya existen, así que no pisa
 * lo que el taller haya editado en el panel. Se puede correr más de una vez.
 */
import { readFileSync } from "fs"
import { join } from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

const POR_TANDA = 170 // 10 modelos de 17 tallas

type Joya = { handle: string; precio: number | null }

export default async function completarPrecios({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const joyas: Joya[] = JSON.parse(
    readFileSync(join(__dirname, "catalogo-vm.json"), "utf8")
  )
  const precioDe = new Map(
    joyas.filter((j) => j.precio).map((j) => [j.handle, j.precio as number])
  )

  const { data: variantes } = await query.graph({
    entity: "variant",
    fields: ["id", "product.handle", "prices.amount", "prices.currency_code"],
    filters: { deleted_at: null },
  })

  type Variante = {
    id: string
    product?: { handle?: string | null } | null
    prices?: ({ currency_code?: string | null } | null)[] | null
  }
  const sinPrecio = (variantes as unknown as Variante[])
    .filter(
      (v) =>
        v.product?.handle &&
        precioDe.has(v.product.handle) &&
        !(v.prices ?? []).some((p) => p?.currency_code === "clp")
    )
    .map((v) => ({ id: v.id, precio: precioDe.get(v.product!.handle!)! }))

  if (!sinPrecio.length) {
    logger.info("Todas las tallas ya tienen precio: no se cambió nada.")
    return
  }

  for (let i = 0; i < sinPrecio.length; i += POR_TANDA) {
    const tanda = sinPrecio.slice(i, i + POR_TANDA)
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: tanda.map((v) => ({
          id: v.id,
          prices: [{ amount: v.precio, currency_code: "clp" }],
        })),
      },
    })
    logger.info(
      `Precio puesto en ${Math.min(i + POR_TANDA, sinPrecio.length)} de ${sinPrecio.length} tallas…`
    )
  }
  logger.info("Listo: todas las tallas tienen su precio.")
}
