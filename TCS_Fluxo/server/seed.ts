import { db } from '../src/prisma/db';
import {
  INITIAL_CLIENTES,
  INITIAL_PROYECTOS,
  INITIAL_ENTREGABLES,
  INITIAL_CUOTAS_CXC,
  INITIAL_COMPROMISOS_CXP,
} from '../src/data/mockData';

async function seed() {
  let inserted = {
    clientes: 0,
    proyectos: 0,
    entregables: 0,
    cuotasCXC: 0,
    compromisosCXP: 0,
  };

  for (const c of INITIAL_CLIENTES) {
    const exists = await db.orm.public.Cliente.first({ id: c.id });
    if (!exists) {
      await db.orm.public.Cliente.create(c);
      inserted.clientes++;
    }
  }

  for (const p of INITIAL_PROYECTOS) {
    const exists = await db.orm.public.Proyecto.first({ id: p.id });
    if (!exists) {
      await db.orm.public.Proyecto.create({
        id: p.id,
        codigo: p.codigo,
        codigoOdoo: p.codigoOdoo ?? null,
        codigoCotizador: p.codigoCotizador ?? null,
        modalidadPago: p.modalidadPago ?? null,
        nombre: p.nombre,
        clienteId: p.clienteId,
        cotizacionId: p.cotizacionId,
        responsablePMO: p.responsablePMO,
        fechaInicio: p.fechaInicio,
        fechaFinEstimada: p.fechaFinEstimada,
        estado: p.estado,
      });
      inserted.proyectos++;
    }
  }

  for (const e of INITIAL_ENTREGABLES) {
    const exists = await db.orm.public.EntregablePMO.first({ id: e.id });
    if (!exists) {
      await db.orm.public.EntregablePMO.create({
        id: e.id,
        proyectoId: e.proyectoId,
        codigoHito: e.codigoHito,
        descripcion: e.descripcion,
        fechaProgramada: e.fechaProgramada,
        fechaEntregaReal: e.fechaEntregaReal ?? null,
        estatus: e.estatus,
        porcentajeAvance: e.porcentajeAvance,
      });
      inserted.entregables++;
    }
  }

  for (const cxc of INITIAL_CUOTAS_CXC) {
    const exists = await db.orm.public.CuotaCXC.first({ id: cxc.id });
    if (!exists) {
      await db.orm.public.CuotaCXC.create({
        id: cxc.id,
        proyectoId: cxc.proyectoId,
        entregableId: cxc.entregableId,
        numeroCuota: cxc.numeroCuota,
        totalCuotas: cxc.totalCuotas,
        descripcion: cxc.descripcion,
        montoUSD: cxc.montoUSD,
        fechaVencimiento: cxc.fechaVencimiento,
        estatus: cxc.estatus,
        numeroFactura: cxc.numeroFactura ?? null,
        fechaFacturacion: cxc.fechaFacturacion ?? null,
        fechaCobroEfectivo: cxc.fechaCobroEfectivo ?? null,
        bancoReceptor: cxc.bancoReceptor ?? null,
        referenciaCobro: cxc.referenciaCobro ?? null,
        tasaCambioAplicada: cxc.tasaCambioAplicada ?? null,
        monedaTasaAplicada: cxc.monedaTasaAplicada ?? null,
        comentarios: cxc.comentarios ?? null,
      });
      inserted.cuotasCXC++;
    }
  }

  for (const cxp of INITIAL_COMPROMISOS_CXP) {
    const exists = await db.orm.public.CompromisoCXP.first({ id: cxp.id });
    if (!exists) {
      await db.orm.public.CompromisoCXP.create({
        id: cxp.id,
        proyectoId: cxp.proyectoId,
        cuotaCxcAsociadaId: cxp.cuotaCxcAsociadaId,
        proveedor: cxp.proveedor,
        rifProveedor: cxp.rifProveedor,
        concepto: cxp.concepto,
        montoUSD: cxp.montoUSD,
        fechaVencimientoCalculada: cxp.fechaVencimientoCalculada,
        estatus: cxp.estatus,
        fechaPagoEfectivo: cxp.fechaPagoEfectivo ?? null,
        soporteComprobante: cxp.soporteComprobante ?? null,
        tasaCambioAplicada: cxp.tasaCambioAplicada ?? null,
        monedaTasaAplicada: cxp.monedaTasaAplicada ?? null,
      });
      inserted.compromisosCXP++;
    }
  }

  console.log('Seed completado. Registros insertados:', inserted);
}

try {
  await seed();
} finally {
  await db.close();
}
