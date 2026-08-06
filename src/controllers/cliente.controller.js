// src/controllers/cliente.controller.js
const db = require('../db');

const obtenerClientes = async (req, res) => {
    try {
        const { orden } = req.query;
        let sql = `
            SELECT 
                c.*,
                (SELECT DATE_FORMAT(MAX(p.fecha_vencimiento), '%Y-%m-%d') 
                 FROM pagos p WHERE p.cliente_id = c.id) AS fecha_vencimiento
            FROM clientes c
        `;

        if (orden === 'apellido') {
            sql += ' ORDER BY c.apellido ASC, c.nombre ASC';
        } else {
            sql += `
                ORDER BY 
                    CASE 
                        WHEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id) IS NULL THEN 3
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) > 5 THEN 3
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) BETWEEN 1 AND 5 THEN 1
                        ELSE 2
                    END ASC,
                    CASE 
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) BETWEEN 1 AND 5
                        THEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)
                    END DESC,
                    CASE 
                        WHEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id) >= CURDATE()
                        THEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)
                    END ASC,
                    c.apellido ASC
            `;
        }

        const [clientes] = await db.query(sql);
        res.json(clientes);
    } catch (error) {
        console.error('Error al obtener clientes:', error);
        res.status(500).json({ error: 'Error al consultar los clientes' });
    }
};

const registrarCliente = async (req, res) => {
    try {
        const { nombre, apellido, dni, email, telefono } = req.body;
        if (!nombre || !apellido || !dni) {
            return res.status(400).json({ error: 'Nombre, apellido y DNI son obligatorios' });
        }

        const query = 'INSERT INTO clientes (nombre, apellido, dni, email, telefono) VALUES (?, ?, ?, ?, ?)';
        const [resultado] = await db.query(query, [nombre, apellido, dni, email || null, telefono || null]);

        res.status(201).json({ 
            mensaje: 'Cliente registrado exitosamente',
            idCliente: resultado.insertId 
        });
    } catch (error) {
        console.error('Error al registrar cliente:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El DNI o el Email ya están registrados' });
        }
        res.status(500).json({ error: 'Error interno al registrar el cliente' });
    }
};

const actualizarCliente = async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre, apellido, dni, email, telefono, estado } = req.body;

        const query = `
            UPDATE clientes 
            SET nombre = ?, apellido = ?, dni = ?, email = ?, telefono = ?, estado = ? 
            WHERE id = ?
        `;
        const [resultado] = await db.query(query, [nombre, apellido, dni, email, telefono, estado, id]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }

        res.json({ mensaje: 'Datos del cliente actualizados correctamente' });
    } catch (error) {
        console.error('Error al actualizar cliente:', error);
        res.status(500).json({ error: 'Error al actualizar el cliente' });
    }
};

const buscarPorDni = async (req, res) => {
    try {
        const { dni } = req.params;
        const query = `
            SELECT 
                c.id AS cliente_id, c.nombre, c.apellido, c.dni, c.estado AS estado_cliente,
                p.fecha_pago, p.fecha_vencimiento, pl.nombre AS nombre_plan,
                CASE 
                    WHEN p.fecha_vencimiento IS NULL THEN 'SIN PAGOS'
                    WHEN p.fecha_vencimiento >= CURRENT_DATE THEN 'AL DIA'
                    ELSE 'VENCIDO'
                END AS estado_cuota
            FROM clientes c
            LEFT JOIN pagos p ON c.id = p.cliente_id
            LEFT JOIN planes pl ON p.plan_id = pl.id
            WHERE c.dni = ?
            ORDER BY p.fecha_pago DESC
            LIMIT 1
        `;

        const [resultados] = await db.query(query, [dni]);
        if (resultados.length === 0) {
            return res.status(404).json({ error: 'No existe ningún cliente registrado con ese DNI' });
        }
        res.json(resultados[0]);
    } catch (error) {
        console.error('Error al consultar estado del cliente:', error);
        res.status(500).json({ error: 'Error al consultar el estado de la cuota' });
    }
};

module.exports = {
    obtenerClientes,
    registrarCliente,
    actualizarCliente,
    buscarPorDni
};