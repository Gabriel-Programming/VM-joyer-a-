/**
 * Carga los 142 modelos de los tres catálogos de VM Joyería:
 *  - Plata 950 nacional (49): se vende por unidad; el cliente elige una o el par.
 *  - Oro 18 kilates (23): igual que plata.
 *  - Argollas de matrimonio en plata con lámina de oro (70): se venden por el par
 *    a precio fijo. Quedan SIN precio hasta que el cliente entregue el precio al
 *    público (el catálogo trae precios de mayorista).
 *
 *   npx medusa exec ./src/scripts/catalogo-completo.ts
 *
 * Se puede correr más de una vez: lo que ya existe no se duplica. Los datos
 * salen de catalogo-vm.json (misma carpeta), que también usa la tienda.
 */
import { readFileSync } from "fs"
import { join } from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  batchLinkProductsToCategoryWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  deleteProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"

// Las fotos se sirven desde la tienda publicada en Vercel (carpeta public/joyas).
const TIENDA_URL = process.env.TIENDA_URL || "https://vm-joyeria.vercel.app"
const NOMBRE_TALLER = "Taller VM Joyería"
const TALLAS = Array.from({ length: 17 }, (_, i) => String(8 + i)) // 8 a 24
const POR_TANDA = 8

type Metal = "plata" | "oro" | "bicolor"
type Joya = {
  handle: string
  titulo: string
  metal: Metal
  /** Precio en CLP. null = precio a confirmar (argollas de matrimonio). */
  precio: number | null
  imagen: string
  ancho: number
  alto: number
  alt: string
  destacado: boolean
  /** a-eleccion: una o el par · par: el par a precio fijo · unidad: un solo anillo */
  venta: "a-eleccion" | "par" | "unidad"
}

const MATERIAL: Record<Metal, string> = {
  plata: "Plata 950 nacional",
  oro: "Oro 18 kilates",
  bicolor: "Plata 950 con lámina de oro",
}

const CATEGORIAS: Record<Metal, { nombre: string; handle: string }> = {
  plata: { nombre: "Plata 950", handle: "plata-950" },
  oro: { nombre: "Oro 18K", handle: "oro-18k" },
  bicolor: { nombre: "Argollas de matrimonio", handle: "argollas-de-matrimonio" },
}

function metadataDe(j: Joya) {
  return {
    metal: j.metal,
    imagen: j.imagen,
    ancho: j.ancho,
    alto: j.alto,
    alt: j.alt,
    destacado: j.destacado,
    venta: j.venta,
  }
}

export default async function catalogoCompleto({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const joyas: Joya[] = JSON.parse(
    readFileSync(join(__dirname, "catalogo-vm.json"), "utf8")
  )
  logger.info(`Catálogo: ${joyas.length} modelos en catalogo-vm.json`)

  // ---- Lo que ya existe -------------------------------------------------------
  const { data: canales } = await query.graph({
    entity: "sales_channel",
    fields: ["id"],
  })
  const { data: perfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id", "type"],
  })
  const { data: bodegas } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const canal = canales[0]
  const perfil = perfiles.find((p) => p.type === "default") ?? perfiles[0]
  const taller = bodegas.find((b) => b.name === NOMBRE_TALLER)
  if (!canal || !perfil || !taller) {
    throw new Error(
      "Falta el canal de venta, el perfil de envío o el taller. Corre primero seed-vm.ts"
    )
  }

  // ---- Categorías: Plata 950, Oro 18K y Argollas de matrimonio ----------------
  const { data: catExistentes } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const faltanCat = Object.values(CATEGORIAS).filter(
    (c) => !catExistentes.some((e) => e.handle === c.handle)
  )
  if (faltanCat.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: faltanCat.map((c) => ({
          name: c.nombre,
          handle: c.handle,
          is_active: true,
        })),
      },
    })
    logger.info(`Categorías creadas: ${faltanCat.map((c) => c.nombre).join(", ")}`)
  }
  // Fuera las categorías de ropa que dejó la instalación de demostración.
  const demo = catExistentes.filter((c) =>
    ["shirts", "sweatshirts", "pants", "merch"].includes(c.handle)
  )
  if (demo.length) {
    await deleteProductCategoriesWorkflow(container).run({
      input: demo.map((c) => c.id),
    })
    logger.info("Categorías de demostración borradas (Shirts, Pants…).")
  }
  const { data: categorias } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const idCategoria = (m: Metal) =>
    categorias.find((c) => c.handle === CATEGORIAS[m].handle)!.id

  // ---- Productos que ya están: se les agrega categoría y datos nuevos ---------
  const { data: yaEstan } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "categories.id"],
    filters: { handle: joyas.map((j) => j.handle) },
  })
  const porHandle = new Map(yaEstan.map((p) => [p.handle, p]))

  if (yaEstan.length) {
    await updateProductsWorkflow(container).run({
      input: {
        products: yaEstan.map((p) => ({
          id: p.id,
          metadata: metadataDe(joyas.find((j) => j.handle === p.handle)!),
        })),
      },
    })
    for (const metal of Object.keys(CATEGORIAS) as Metal[]) {
      const sinCategoria = yaEstan.filter((p) => {
        const j = joyas.find((x) => x.handle === p.handle)!
        return (
          j.metal === metal &&
          !(p.categories ?? []).some((c) => c?.id === idCategoria(metal))
        )
      })
      if (sinCategoria.length) {
        await batchLinkProductsToCategoryWorkflow(container).run({
          input: { id: idCategoria(metal), add: sinCategoria.map((p) => p.id) },
        })
      }
    }
    logger.info(`${yaEstan.length} modelos que ya estaban quedaron actualizados.`)
  }

  // ---- Modelos nuevos ----------------------------------------------------------
  const nuevas = joyas.filter((j) => !porHandle.has(j.handle))
  if (!nuevas.length) {
    logger.info("No hay modelos nuevos que crear.")
    return
  }

  // Opción "Talla" compartida (la misma que usan los modelos que ya estaban).
  const { data: opciones } = await query.graph({
    entity: "product_option",
    fields: ["id", "title", "is_exclusive"],
    filters: { title: "Talla" },
  })
  let opcionTalla = opciones.find((o) => !o.is_exclusive)
  if (!opcionTalla) {
    const { result } = await createProductOptionsWorkflow(container).run({
      input: { product_options: [{ title: "Talla", values: TALLAS }] },
    })
    opcionTalla = result[0] as any
  }

  const producto = (j: Joya) => {
    const base = {
      title: j.titulo,
      handle: j.handle,
      description: j.alt,
      material: MATERIAL[j.metal],
      status: ProductStatus.PUBLISHED,
      shipping_profile_id: perfil.id,
      thumbnail: TIENDA_URL + j.imagen,
      images: [{ url: TIENDA_URL + j.imagen }],
      metadata: metadataDe(j),
      category_ids: [idCategoria(j.metal)],
      sales_channels: [{ id: canal.id }],
    }

    if (j.metal === "bicolor") {
      // Argollas de matrimonio: una sola variante. Las dos tallas (una por
      // persona) viajan en el pedido. Se fabrican a pedido: sin control de stock.
      const nombre = j.venta === "par" ? "Par" : "Unidad"
      return {
        ...base,
        options: [{ title: "Venta", values: [nombre] }],
        variants: [
          {
            title: nombre,
            sku: `${j.handle}-${nombre}`.toUpperCase(),
            options: { Venta: nombre },
            prices: j.precio ? [{ amount: j.precio, currency_code: "clp" }] : [],
            manage_inventory: false,
          },
        ],
      }
    }

    // Plata y oro: una variante por talla, precio por unidad (el par = 2 unidades).
    return {
      ...base,
      options: [{ id: opcionTalla!.id }],
      variants: TALLAS.map((talla) => ({
        title: `Talla ${talla}`,
        sku: `${j.handle}-t${talla}`.toUpperCase(),
        options: { Talla: talla },
        prices: [{ amount: j.precio!, currency_code: "clp" }],
        manage_inventory: true,
        allow_backorder: true,
      })),
    }
  }

  for (let i = 0; i < nuevas.length; i += POR_TANDA) {
    const tanda = nuevas.slice(i, i + POR_TANDA)
    await createProductsWorkflow(container).run({
      input: { products: tanda.map(producto) as any },
    })

    // Stock inicial 0 en el taller para las tallas de plata y oro.
    const skus = tanda
      .filter((j) => j.metal !== "bicolor")
      .flatMap((j) => TALLAS.map((t) => `${j.handle}-t${t}`.toUpperCase()))
    if (skus.length) {
      const { data: variantes } = await query.graph({
        entity: "variant",
        fields: ["sku", "inventory_items.inventory_item_id"],
        filters: { sku: skus },
      })
      await createInventoryLevelsWorkflow(container).run({
        input: {
          inventory_levels: variantes.flatMap((v) =>
            (v.inventory_items ?? []).map((item) => ({
              location_id: taller.id,
              inventory_item_id: item!.inventory_item_id,
              stocked_quantity: 0,
            }))
          ),
        },
      })
    }
    logger.info(
      `Creados ${Math.min(i + POR_TANDA, nuevas.length)} de ${nuevas.length} modelos nuevos…`
    )
  }

  logger.info("Listo: los 142 modelos están en Medusa.")
}
