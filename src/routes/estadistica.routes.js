const express = require('express');
const router = express.Router();
const { obtenerEstadisticas } = require('../controllers/estadistica.controller');

router.get('/', obtenerEstadisticas);

module.exports = router;