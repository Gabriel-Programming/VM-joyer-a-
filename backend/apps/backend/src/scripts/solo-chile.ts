/**
 * Deja Medusa solo para Chile.
 *
 *   npx medusa exec ./src/scripts/solo-chile.ts
 *
 * Qué hace (se puede correr más de una vez sin duplicar nada):
 *  1. Borra las regiones que no son Chile (la "Europe" del demo).
 *  2. Borra las bodegas que no son "Taller VM Joyería", con sus envíos.
 *  3. Deja el peso chileno (CLP) como única moneda, con el IVA incluido en los precios.
 *  4. Deja solo el impuesto de Chile: IVA 19 %.
 *  5. Crea los envíos del taller para todo Chile: retiro en el taller y envío a domicilio.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createLocationFulfillmentSetWorkflow,
  createShippingOptionsWorkflow,
  createTaxRegionsWorkflow,
  deleteFulfillmentSetsWorkflow,
  deleteRegionsWorkflow,
  deleteShippingOptionsWorkflow,
  deleteStockLocationsWorkflow,
  deleteTaxRegionsWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"

const NOMBRE_TALLER = "Taller VM Joyería"

// Precio provisorio del envío a domicilio. Cámbialo cuando el cliente lo confirme
// (aquí o en el panel: Configuración → Ubicaciones y envíos).
const PRECIO_ENVIO_DOMICILIO = 4990

export default async function soloChile({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const tax = container.resolve(Modules.TAX)

  // 1. Regiones: solo Chile
  const { data: regiones } = await query.graph({
    entity: "region",
    fields: ["id", "name", "countries.iso_2"],
  })
  const chile = regiones.find((r) =>
    r.countries?.some((c) => c?.iso_2 === "cl")
  )
  if (!chile) {
    throw new Error("No existe la región Chile. Corre primero seed-vm.ts")
  }
  const otrasRegiones = regiones.filter((r) => r.id !== chile.id)
  if (otrasRegiones.length) {
    await deleteRegionsWorkflow(container).run({
      input: { ids: otrasRegiones.map((r) => r.id) },
    })
    logger.info(
      `Regiones borradas: ${otrasRegiones.map((r) => r.name).join(", ")}`
    )
  }
  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: chile.id },
      update: { automatic_taxes: true, is_tax_inclusive: true },
    },
  })

  // 2. Bodegas: solo el taller
  const { data: ubicaciones } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "fulfillment_sets.id"],
  })
  const taller = ubicaciones.find((u) => u.name === NOMBRE_TALLER)
  if (!taller) {
    throw new Error(`No existe la ubicación "${NOMBRE_TALLER}"`)
  }

  const { data: opcionesEnvio } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "service_zone.fulfillment_set_id"],
  })

  for (const ubicacion of ubicaciones.filter((u) => u.id !== taller.id)) {
    const sets = (ubicacion.fulfillment_sets ?? [])
      .filter(Boolean)
      .map((s) => s!.id)
    const opciones = opcionesEnvio.filter((o) =>
      sets.includes(o.service_zone?.fulfillment_set_id as string)
    )
    if (opciones.length) {
      await deleteShippingOptionsWorkflow(container).run({
        input: { ids: opciones.map((o) => o.id) },
      })
    }
    if (sets.length) {
      await deleteFulfillmentSetsWorkflow(container).run({
        input: { ids: sets },
      })
    }
    await deleteStockLocationsWorkflow(container).run({
      input: { ids: [ubicacion.id] },
    })
    logger.info(`Bodega borrada: ${ubicacion.name}`)
  }

  // 3. Tienda: solo pesos chilenos, con IVA incluido
  const { data: tiendas } = await query.graph({
    entity: "store",
    fields: ["id"],
  })
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: tiendas[0].id },
      update: {
        supported_currencies: [
          { currency_code: "clp", is_default: true, is_tax_inclusive: true },
        ],
        default_region_id: chile.id,
        default_location_id: taller.id,
      },
    },
  })
  logger.info("Moneda única: CLP con IVA incluido")

  // 4. Impuestos: solo IVA de Chile
  const regionesImpuesto = (await tax.listTaxRegions({})).filter(
    (t) => !t.parent_id
  )
  const impuestosAjenos = regionesImpuesto.filter(
    (t) => t.country_code !== "cl"
  )
  if (impuestosAjenos.length) {
    await deleteTaxRegionsWorkflow(container).run({
      input: { ids: impuestosAjenos.map((t) => t.id) },
    })
  }
  if (!regionesImpuesto.some((t) => t.country_code === "cl")) {
    await createTaxRegionsWorkflow(container).run({
      input: [
        {
          country_code: "cl",
          provider_id: "tp_system",
          default_tax_rate: { name: "IVA", code: "IVA", rate: 19 },
        },
      ],
    })
  }
  logger.info("Impuesto: IVA 19 % para Chile")

  // 5. Envíos del taller para todo Chile
  let setId = taller.fulfillment_sets?.find(Boolean)?.id
  if (!setId) {
    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: taller.id,
        fulfillment_set_data: { name: "Envíos dentro de Chile", type: "shipping" },
      },
    })
    const { data: recargado } = await query.graph({
      entity: "stock_location",
      fields: ["fulfillment_sets.id"],
      filters: { id: taller.id },
    })
    setId = recargado[0].fulfillment_sets?.find(Boolean)?.id
  }
  if (!setId) {
    throw new Error("No se pudo crear el conjunto de envíos del taller")
  }

  let [zona] = await fulfillment.listServiceZones({
    fulfillment_set: { id: setId },
  })
  if (!zona) {
    zona = await fulfillment.createServiceZones({
      name: "Todo Chile",
      fulfillment_set_id: setId,
      geo_zones: [{ type: "country", country_code: "cl" }],
    })
  }

  const yaTiene = opcionesEnvio.some(
    (o) => o.service_zone?.fulfillment_set_id === setId
  )
  if (!yaTiene) {
    const [perfil] = await fulfillment.listShippingProfiles({ type: "default" })
    const reglas = [
      { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
      { attribute: "is_return", value: "false", operator: "eq" as const },
    ]
    const opcion = (
      nombre: string,
      codigo: string,
      descripcion: string,
      precio: number
    ) => ({
      name: nombre,
      price_type: "flat" as const,
      provider_id: "manual_manual",
      service_zone_id: zona.id,
      shipping_profile_id: perfil.id,
      type: { label: nombre, description: descripcion, code: codigo },
      prices: [
        { currency_code: "clp", amount: precio },
        { region_id: chile.id, amount: precio },
      ],
      rules: reglas,
    })

    await createShippingOptionsWorkflow(container).run({
      input: [
        opcion(
          "Retiro en el taller",
          "retiro-taller",
          "Gratis. Te avisamos cuando tu joya esté lista para retirar.",
          0
        ),
        opcion(
          "Envío a domicilio",
          "envio-domicilio",
          "Despacho a cualquier comuna de Chile.",
          PRECIO_ENVIO_DOMICILIO
        ),
      ],
    })
    logger.info("Envíos creados: retiro en el taller y envío a domicilio")
  }

  logger.info("Listo: Medusa quedó solo para Chile.")
}
