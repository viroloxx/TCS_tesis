import 'dotenv/config';
import express from 'express';
import { db } from '../src/prisma/db';

const app = express();
const PORT = Number(process.env.API_PORT ?? 3001);

app.use(express.json());

// Convierte campos null de PostgreSQL en undefined para coincidir con los tipos opcionales del frontend
function stripNulls<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v !== null) out[k] = v;
  }
  return out as T;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'tcs-fluxo-api',
    databaseConfigured: Boolean(process.env.DATABASE_URL),
  });
});

// Carga inicial de las 5 tablas desde PostgreSQL
app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [clientes, proyectos, entregables, cuotasCXC, compromisosCXP] = await Promise.all([
      db.orm.public.Cliente.orderBy((c) => c.id.asc()).all(),
      db.orm.public.Proyecto.orderBy((p) => p.id.asc()).all(),
      db.orm.public.EntregablePMO.orderBy((e) => e.id.asc()).all(),
      db.orm.public.CuotaCXC.orderBy((c) => c.id.asc()).all(),
      db.orm.public.CompromisoCXP.orderBy((c) => c.id.asc()).all(),
    ]);

    res.json({
      clientes: clientes.map(stripNulls),
      proyectos: proyectos.map(stripNulls),
      entregables: entregables.map(stripNulls),
      cuotasCXC: cuotasCXC.map(stripNulls),
      compromisosCXP: compromisosCXP.map(stripNulls),
    });
  } catch (error) {
    console.error('Error en GET /api/bootstrap:', error);
    res.status(500).json({ error: 'No se pudieron cargar los datos desde PostgreSQL.' });
  }
});

// Persiste cambios en una o varias cuotas CXC (cobro normal, mayor porcentaje, monto exacto o liquidación total)
app.put('/api/cuotas-cxc/batch', async (req, res) => {
  const cuotas = req.body?.cuotas;
  if (!Array.isArray(cuotas) || cuotas.length === 0) {
    res.status(400).json({ error: 'Se requiere un arreglo no vacío en "cuotas".' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const c of cuotas) {
        if (!c?.id) continue;
        await tx.orm.public.CuotaCXC.where({ id: String(c.id) }).update({
          montoUSD: Number(c.montoUSD),
          fechaVencimiento: String(c.fechaVencimiento),
          estatus: String(c.estatus),
          numeroFactura: c.numeroFactura ?? null,
          fechaFacturacion: c.fechaFacturacion ?? null,
          fechaCobroEfectivo: c.fechaCobroEfectivo ?? null,
          bancoReceptor: c.bancoReceptor ?? null,
          referenciaCobro: c.referenciaCobro ?? null,
          tasaCambioAplicada: c.tasaCambioAplicada ?? null,
          monedaTasaAplicada: c.monedaTasaAplicada ?? null,
          comentarios: c.comentarios ?? null,
        });
      }
    });

    res.json({ ok: true, updated: cuotas.length });
  } catch (error) {
    console.error('Error en PUT /api/cuotas-cxc/batch:', error);
    res.status(500).json({ error: 'No se pudieron guardar las cuotas CXC.' });
  }
});

// Persiste pago de un compromiso CXP
app.patch('/api/compromisos-cxp/:id', async (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};

  try {
    await db.orm.public.CompromisoCXP.where({ id }).update({
      estatus: String(body.estatus ?? 'Pagado'),
      fechaPagoEfectivo: body.fechaPagoEfectivo ?? null,
      soporteComprobante: body.soporteComprobante ?? null,
      tasaCambioAplicada: body.tasaCambioAplicada ?? null,
      monedaTasaAplicada: body.monedaTasaAplicada ?? null,
    });

    res.json({ ok: true, id });
  } catch (error) {
    console.error(`Error en PATCH /api/compromisos-cxp/${id}:`, error);
    res.status(500).json({ error: 'No se pudo guardar el compromiso CXP.' });
  }
});

// Persiste cambio de fecha de entregable PMO y las fechas de vencimiento de sus cuotas asociadas
app.patch('/api/entregables/:id/fecha', async (req, res) => {
  const { id } = req.params;
  const { fechaProgramada, cuotasActualizadas } = req.body ?? {};

  if (!fechaProgramada || typeof fechaProgramada !== 'string') {
    res.status(400).json({ error: 'Se requiere "fechaProgramada".' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.orm.public.EntregablePMO.where({ id }).update({ fechaProgramada });

      if (Array.isArray(cuotasActualizadas)) {
        for (const c of cuotasActualizadas) {
          if (!c?.id || !c?.fechaVencimiento) continue;
          await tx.orm.public.CuotaCXC.where({ id: String(c.id) }).update({
            fechaVencimiento: String(c.fechaVencimiento),
          });
        }
      }
    });

    res.json({ ok: true, id, fechaProgramada });
  } catch (error) {
    console.error(`Error en PATCH /api/entregables/${id}/fecha:`, error);
    res.status(500).json({ error: 'No se pudo actualizar la fecha del entregable.' });
  }
});

app.listen(PORT, () => {
  console.log(`API local escuchando en http://localhost:${PORT}`);
});
