const db = require('../db');

// ==========================================
// ENDPOINTS: Gestión de Pagos
// ==========================================

const registrarPago = async (req, res) => {
    try {
        const { cliente_id, plan_id, monto_abonado } = req.body;

        if (!cliente_id || !plan_id || !monto_abonado) {
            return res.status(400).json({ error: 'Faltan datos para procesar el pago' });
        }

        // 1. Buscar cuántos días dura el plan elegido
        const [planes] = await db.query('SELECT duracion_dias FROM planes WHERE id = ?', [plan_id]);
        
        if (planes.length === 0) {
            return res.status(404).json({ error: 'El plan seleccionado no existe' });
        }

        const duracionDias = planes[0].duracion_dias;

        // 2. Calcular la fecha de vencimiento en JavaScript
        const fechaVencimiento = new Date();
        fechaVencimiento.setDate(fechaVencimiento.getDate() + duracionDias);

        // Formateamos la fecha (YYYY-MM-DD)
        const vencimientoFormateado = fechaVencimiento.toISOString().split('T')[0];

        // 3. Registrar el pago en la base de datos
        const queryPago = 'INSERT INTO pagos (cliente_id, plan_id, monto_abonado, fecha_vencimiento) VALUES (?, ?, ?, ?)';
        const [resultado] = await db.query(queryPago, [cliente_id, plan_id, monto_abonado, vencimientoFormateado]);

        // 4. EL NUEVO PASO: Actualizar al cliente a estado 'activo'
        const queryUpdate = "UPDATE clientes SET estado = 'activo' WHERE id = ?";
        await db.query(queryUpdate, [cliente_id]);

        res.status(201).json({ 
            mensaje: 'Pago registrado y cliente activado exitosamente', 
            vencimiento: vencimientoFormateado 
        });

    } catch (error) {
        console.error('Error al procesar el pago:', error);
        res.status(500).json({ error: 'Error interno al registrar el pago' });
    }
};

// ==========================================
// ENDPOINT: Obtener todos los pagos
// ==========================================
const obtenerPagos = async (req, res) => {
    try {
        const query = `
            SELECT 
                p.id AS pago_id,
                c.nombre AS cliente_nombre,
                c.apellido AS cliente_apellido,
                c.dni AS cliente_dni,
                pl.nombre AS plan_nombre,
                p.monto_abonado,
                DATE_FORMAT(p.fecha_pago, '%Y-%m-%d') AS fecha_pago,
                DATE_FORMAT(p.fecha_vencimiento, '%Y-%m-%d') AS fecha_vencimiento
            FROM pagos p
            JOIN clientes c ON p.cliente_id = c.id
            JOIN planes pl ON p.plan_id = pl.id
            ORDER BY p.fecha_pago DESC
        `;

        const [pagos] = await db.query(query);
        res.json(pagos);

    } catch (error) {
        console.error('Error al obtener los pagos:', error);
        res.status(500).json({ error: 'Error al consultar el historial de pagos' });
    }
};

module.exports = {
    registrarPago,
    obtenerPagos
};