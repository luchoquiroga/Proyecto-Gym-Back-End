// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const { registrarUsuario, login } = require('../controllers/auth.controller');

// Como en el index.js lo vamos a montar sobre '/api', acá van directo los nombres finales:
router.post('/', registrarUsuario);
router.post('/', login);

module.exports = router;