const mysql = require('mysql2');
require('dotenv').config();

// Creamos la conexión usando los datos del archivo .env
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Verificamos que conecte bien
pool.getConnection((err, connection) => {
    if (err) {
        console.error('❌ Error al conectar a la base de datos:', err.message);
        if (connection) connection.release();
        return;
    }
    console.log('🔗 ¡Conectado exitosamente a la base de datos MySQL!');
    if (connection) connection.release();
});

module.exports = pool.promise();