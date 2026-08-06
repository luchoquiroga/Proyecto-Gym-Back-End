const express = require('express');
const router = express.Router();
const { obtenerPlanes, registrarPlan } = require('../controllers/plan.controller');

router.get('/', obtenerPlanes);
router.post('/', registrarPlan);

module.exports = router;