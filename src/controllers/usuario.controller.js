const db = require('../db');

// ==========================================
// ENDPOINT: Obtener todos los usuarios
// ==========================================
const obtenerUsuarios = async (req, res) => {
    try {
        // Ejecutamos la consulta SQL
        const [rows] = await db.query('SELECT id, nombre, email, rol, telefono FROM usuarios');
        res.json(rows); // Devolvemos los usuarios en formato JSON
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
        res.status(500).json({ error: 'Error interno del servidor al consultar usuarios' });
    }
};

// ==========================================
// ENDPOINT: Registrar un nuevo usuario
// ==========================================
const registrarUsuario = async (req, res) => {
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
};

// ==========================================
// ENDPOINT: Iniciar Sesión (Login)
// ==========================================
const iniciarSesion = async (req, res) => {
  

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
};

// ==========================================
// ENDPOINT: Eliminar un usuario por ID
// ==========================================
const eliminarUsuario = async (req, res) => {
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
};

module.exports = {
    obtenerUsuarios,
    registrarUsuario,
    iniciarSesion,
    eliminarUsuario
};