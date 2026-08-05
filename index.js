const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./src/db'); // Importamos la conexión

const app = express();

const jwt = require('jsonwebtoken');
const cron = require('node-cron');

// Middlewares
app.use(cors());
app.use(express.json());

// Ruta de prueba general
app.get('/', (req, res) => {
    res.json({ mensaje: '¡Servidor del Gimnasio funcionando al 100%!' });
});


// Tarea programada: Se ejecuta todos los días a las 00:00 hrs ('0 0 * * *')
cron.schedule('0 0 * * *', async () => {
    console.log('Ejecutando tarea programada: Revisión automática de estados...');
    try {
        // 1. Pasa a 'moroso' a los activos cuyo último pago venció hace más de 5 días
        const queryMorosos = `
            UPDATE clientes 
            SET estado = 'moroso' 
            WHERE estado = 'activo' 
            AND id NOT IN (
                SELECT cliente_id 
                FROM pagos 
                WHERE fecha_vencimiento >= DATE_SUB(CURDATE(), INTERVAL 0 DAY)
            )
        `;
        const [resMorosos] = await db.query(queryMorosos);

        // 2. (Opcional) Si querés que los morosos de más de 2 meses pasen a 'inactivo' automáticamente
        const queryInactivos = `
            UPDATE clientes 
            SET estado = 'inactivo' 
            WHERE estado = 'moroso' 
            AND id NOT IN (
                SELECT cliente_id 
                FROM pagos  
                WHERE fecha_vencimiento >= DATE_SUB(CURDATE(), INTERVAL 5 DAY)
            )
        `;
        const [resInactivos] = await db.query(queryInactivos);

        console.log(`Revisión completada -> Pasados a moroso: ${resMorosos.affectedRows} | Pasados a inactivo: ${resInactivos.affectedRows}`);
        
    } catch (error) {
        console.error('Error al ejecutar la revisión de estados:', error);
    }
});

// ==========================================
// ENDPOINT: Obtener todos los usuarios
// ==========================================
app.get('/api/usuarios', async (req, res) => {
    try {
        // Ejecutamos la consulta SQL
        const [rows] = await db.query('SELECT id, nombre, email, rol, telefono FROM usuarios');
        res.json(rows); // Devolvemos los usuarios en formato JSON
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
        res.status(500).json({ error: 'Error interno del servidor al consultar usuarios' });
    }
});

const bcrypt = require('bcrypt');

// ==========================================
// ENDPOINT: Registrar un nuevo usuario
// ==========================================
app.post('/api/register', async (req, res) => {
    try {
        const { nombre, email, password, rol, telefono } = req.body;

        // 1. Validar que vengan todos los campos obligatorios
        if (!nombre || !email || !password) {
            return res.status(400).json({ error: 'Faltan datos obligatorios (nombre, email, password)' });
        }

        // 2. Validar que el email tenga un formato válido (contenga @ y un punto)
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'El formato del email no es válido (debe incluir @)' });
        }

        // 3. Verificar si el email ya existe en la base de datos
        const [existingUser] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ error: 'El correo electrónico ya se encuentra registrado' });
        }

        // 4. Hashear la contraseña de forma segura
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // 5. Guardar en la base de datos
        const query = 'INSERT INTO usuarios (nombre, email, pass, rol, telefono) VALUES (?, ?, ?, ?, ?)';
        await db.query(query, [nombre, email, hashedPassword, rol || 'cliente', telefono || null]);

        res.status(201).json({ mensaje: '¡Usuario registrado exitosamente con contraseña segura!' });

    } catch (error) {
        // Manejador de errores general
        console.error('Error en el registro:', error);
        res.status(500).json({ error: 'Error interno del servidor al registrar el usuario' });
    }
});

// ==========================================
// ENDPOINT: Iniciar Sesión (Login)
// ==========================================
app.post('/api/login', async (req, res) => {
  

    try {
        const { email, pass } = req.body;
        

        // 1. Validar que manden los datos
        if (!email || !pass) {
            return res.status(400).json({ error: 'Por favor ingresá email y contraseña' });
        }

        // 2. Buscar al usuario en la base de datos por su email
        const [usuarios] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        
        // Si el array está vacío, el email no existe
        if (usuarios.length === 0) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const usuario = usuarios[0]; // Nos quedamos con el primer (y único) resultado

        // 3. Comparar la contraseña en texto plano con el hash de la base de datos
        const passwordValida = await bcrypt.compare(pass, usuario.pass);

        if (!passwordValida) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const token = jwt.sign(
        { id: usuario.id, rol: usuario.rol }, 
        'MI_CLAVE_SECRETA_SUPER_SEGURA', // En producción esto va en un archivo .env
        { expiresIn: '8h' } // El token dura 8 horas
    );

        // 4. Si todo está bien, le damos la bienvenida
        // (No devolvemos el hash de la contraseña por seguridad)
        res.status(200).json({
            mensaje: '¡Login exitoso!',
            token: token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                email: usuario.email,
                rol: usuario.rol
            }
        });

    } catch (error) {
        console.error('Error en el login:', error);
        res.status(500).json({ error: 'Error interno del servidor al iniciar sesión' });
    }
});

// ==========================================
// ENDPOINT: Eliminar un usuario por ID
// ==========================================
app.delete('/api/usuarios/:id', async (req, res) => {
    try {
        const { id } = req.params; // Capturamos el ID de la URL

        const [resultado] = await db.query('DELETE FROM usuarios WHERE id = ?', [id]);

        // Si affectedRows es 0, significa que no encontró a nadie con ese ID
        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json({ mensaje: `El usuario con ID ${id} fue eliminado correctamente` });

    } catch (error) {
        console.error('Error al eliminar usuario:', error);
        res.status(500).json({ error: 'Error interno del servidor al eliminar' });
    }
});



// ==========================================
// ENDPOINTS: Gestión de Clientes / Socios
// ==========================================

// 1. Obtener todos los clientes
// GET /api/clientes - Ordenamiento inteligente para Gimnasios
// GET /api/clientes - Ordenamiento profesional con "Regla de los 5 días"
app.get('/api/clientes', async (req, res) => {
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
                        -- NIVEL 3 (AL FONDO): Sin pago o vencidos hace más de 5 días
                        WHEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id) IS NULL THEN 3
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) > 5 THEN 3
                        
                        -- NIVEL 1 (ARRIBA DE TODO): Vencidos recientes (entre ayer y hace 5 días)
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) BETWEEN 1 AND 5 THEN 1
                        
                        -- NIVEL 2 (AL MEDIO): Vencen hoy o en el futuro
                        ELSE 2
                    END ASC,
                    
                    -- Orden interno Nivel 1: Del vencido ayer al de hace 5 días (DESC)
                    CASE 
                        WHEN DATEDIFF(CURDATE(), (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)) BETWEEN 1 AND 5
                        THEN (SELECT MAX(p.fecha_vencimiento) FROM pagos p WHERE p.cliente_id = c.id)
                    END DESC,
                    
                    -- Orden interno Nivel 2: HOY -> Mañana -> En 20 días (ASC)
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
});

// 2. Registrar un nuevo cliente
app.post('/api/clientes', async (req, res) => {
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
        // Si el DNI o Email ya existen, MySQL tira un error de duplicidad (código 1062)
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El DNI o el Email ya están registrados' });
        }
        res.status(500).json({ error: 'Error interno al registrar el cliente' });
    }
});

// 3. Actualizar datos de un cliente (ej: cambiar estado o teléfono)
app.put('/api/clientes/:id', async (req, res) => {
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
});


// ==========================================
// ENDPOINTS: Gestión de Planes
// ==========================================

app.get('/api/planes', async (req, res) => {
    try {
        const [planes] = await db.query('SELECT * FROM planes');
        res.json(planes);
    } catch (error) {
        console.error('Error al obtener planes:', error);
        res.status(500).json({ error: 'Error al consultar los planes' });
    }
});

app.post('/api/planes', async (req, res) => {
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
});



// ==========================================
// ENDPOINTS: Gestión de Pagos
// ==========================================

app.post('/api/pagos', async (req, res) => {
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
});

// ==========================================
// ENDPOINT: Obtener todos los pagos
// ==========================================
app.get('/api/pagos', async (req, res) => {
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
});

// ==========================================
// ENDPOINT: Consultar estado de cuota por DNI
// ==========================================
app.get('/api/clientes/buscar/:dni', async (req, res) => {
    try {
        const { dni } = req.params;

        // Buscamos al cliente y su ÚLTIMO pago realizado (usando LEFT JOIN por si nunca pagó)
        const query = `
            SELECT 
                c.id AS cliente_id,
                c.nombre,
                c.apellido,
                c.dni,
                c.estado AS estado_cliente,
                p.fecha_pago,
                p.fecha_vencimiento,
                pl.nombre AS nombre_plan,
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
});

// GET /api/estadisticas - Devuelve métricas generales del gimnasio
app.get('/api/estadisticas', async (req, res) => {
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
});

// Arrancar el servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});