const db = require('../db');

// GET /api/estadisticas - Devuelve métricas generales del gimnasio
const obtenerEstadisticas = async (req, res) => {
    try {
        // 1. Conteo de clientes activos, inactivos y total
        const queryClientes = `
            SELECT 
                SUM(CASE WHEN estado = 'activo' THEN 1 ELSE 0 END) AS activos,
                SUM(CASE WHEN estado = 'inactivo' THEN 1 ELSE 0 END) AS inactivos,
                COUNT(*) AS total_clientes
            FROM clientes
        `;
        const [resClientes] = await db.query(queryClientes);

        // 2. Recaudación total del mes actual
        const queryRecaudacion = `
            SELECT IFNULL(SUM(monto_abonado), 0) AS recaudacion_mes
            FROM pagos
            WHERE MONTH(fecha_pago) = MONTH(CURRENT_DATE()) 
              AND YEAR(fecha_pago) = YEAR(CURRENT_DATE())
        `;
        const [resRecaudacion] = await db.query(queryRecaudacion);

        // Respondemos con un JSON limpio para consumir en Java
        res.status(200).json({
            clientes: {
                activos: Number(resClientes[0].activos || 0),
                inactivos: Number(resClientes[0].inactivos || 0),
                total: Number(resClientes[0].total_clientes || 0)
            },
            finanzas: {
                recaudacion_mes: Number(resRecaudacion[0].recaudacion_mes || 0)
            }
        });

    } catch (error) {
        console.error('Error al obtener estadísticas:', error);
        res.status(500).json({ error: 'Error interno al calcular estadísticas' });
    }
};

module.exports = {
    obtenerEstadisticas
};