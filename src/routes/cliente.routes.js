// src/routes/cliente.routes.js
const express = require('express');
const router = express.Router();
const {
    obtenerClientes,
    registrarCliente,
    actualizarCliente,
    buscarPorDni
} = require('../controllers/cliente.controller');

router.get('/', obtenerClientes);
router.post('/', registrarCliente);
router.put('/:id', actualizarCliente);
router.get('/buscar/:dni', buscarPorDni);

module.exports = router;