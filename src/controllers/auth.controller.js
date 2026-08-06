// src/controllers/auth.controller.js
const db = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// ==========================================
// REGISTRO (/api/register)
// ==========================================
const registrarUsuario = async (req, res) => {
    try {
        const { nombre, email, password, rol, telefono } = req.body;

        if (!nombre || !email || !password) {
            return res.status(400).json({ error: 'Faltan datos obligatorios (nombre, email, password)' });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'El formato del email no es válido (debe incluir @)' });
        }

        const [existingUser] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ error: 'El correo electrónico ya se encuentra registrado' });
        }

        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const query = 'INSERT INTO usuarios (nombre, email, pass, rol, telefono) VALUES (?, ?, ?, ?, ?)';
        await db.query(query, [nombre, email, hashedPassword, rol || 'cliente', telefono || null]);

        res.status(201).json({ mensaje: '¡Usuario registrado exitosamente con contraseña segura!' });
    } catch (error) {
        console.error('Error en el registro:', error);
        res.status(500).json({ error: 'Error interno del servidor al registrar el usuario' });
    }
};

// ==========================================
// LOGIN (/api/login) -> ACÁ SE USA EL JWT
// ==========================================
const login = async (req, res) => {
    try {
        const { email, pass } = req.body;

        if (!email || !pass) {
            return res.status(400).json({ error: 'Por favor ingresá email y contraseña' });
        }

        const [usuarios] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        if (usuarios.length === 0) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const usuario = usuarios[0];
        const passwordValida = await bcrypt.compare(pass, usuario.pass);

        if (!passwordValida) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        // Generación del token JWT
        const token = jwt.sign(
            { id: usuario.id, rol: usuario.rol },
            process.env.JWT_SECRET || 'MI_CLAVE_SECRETA_SUPER_SEGURA',
            { expiresIn: '8h' }
        );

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
};

module.exports = {
    registrarUsuario,
    login
};