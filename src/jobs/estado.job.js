// src/jobs/estado.job.js
const cron = require('node-cron');
const db = require('../db');

const iniciarJobEstados = () => {
    cron.schedule('0 0 * * *', async () => {
        console.log('Ejecutando tarea programada: Revisión automática de estados...');
        try {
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
};

module.exports = iniciarJobEstados;