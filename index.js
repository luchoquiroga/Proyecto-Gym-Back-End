// index.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const iniciarJobEstados = require('./src/jobs/estado.job');

// Importación de rutas
const authRoutes = require('./src/routes/auth.routes');
const usuarioRoutes = require('./src/routes/usuario.routes');
const clienteRoutes = require('./src/routes/cliente.routes');
const planRoutes = require('./src/routes/plan.routes');
const pagoRoutes = require('./src/routes/pago.routes');
const estadisticaRoutes = require('./src/routes/estadistica.routes');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Ruta de prueba
app.get('/', (req, res) => {
    res.json({ mensaje: '¡Servidor del Gimnasio funcionando y estructurado en capas!' });
});

// Configuración de rutas (Montamos cada prefijo en su enrutador)
app.use('/api', authRoutes); // Maneja /api/register y /api/login
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/clientes', clienteRoutes);
app.use('/api/planes', planRoutes);
app.use('/api/pagos', pagoRoutes);
app.use('/api/estadisticas', estadisticaRoutes);

// Iniciamos la tarea programada en segundo plano
iniciarJobEstados();

// Arrancar el servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});