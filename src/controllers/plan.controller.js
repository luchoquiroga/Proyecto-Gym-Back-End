const db = require('../db');

// ==========================================
// ENDPOINTS: Gestión de Planes
// ==========================================

const obtenerPlanes = async (req, res) => {
    try {
        const [planes] = await db.query('SELECT * FROM planes');
        res.json(planes);
    } catch (error) {
        console.error('Error al obtener planes:', error);
        res.status(500).json({ error: 'Error al consultar los planes' });
    }
};

const registrarPlan = async (req, res) => {
    try {
        const { nombre, precio, duracion_dias } = req.body;

        if (!nombre || !precio || !duracion_dias) {
            return res.status(400).json({ error: 'Faltan datos obligatorios del plan' });
        }

        const query = 'INSERT INTO planes (nombre, precio, duracion_dias) VALUES (?, ?, ?)';
        const [resultado] = await db.query(query, [nombre, precio, duracion_dias]);

        res.status(201).json({ mensaje: 'Plan creado con éxito', idPlan: resultado.insertId });
    } catch (error) {
        console.error('Error al crear plan:', error);
        res.status(500).json({ error: 'Error interno al registrar el plan' });
    }
};

module.exports = {
    obtenerPlanes,
    registrarPlan
};