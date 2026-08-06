const express = require('express');
const router = express.Router();
const{ obtenerUsuarios, registrarUsuario, iniciarSesion, eliminarUsuario } = require('../controllers/usuario.controller');

router.get('/api/usuarios', obtenerUsuarios);
router.post('/api/register', registrarUsuario);
router.post('/api/login', iniciarSesion);
router.delete('/api/usuarios/:id', eliminarUsuario);

module.exports = router;