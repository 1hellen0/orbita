const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { authJwt } = require('../middlewares/authJwt');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    error: 'Demasiados intentos de inicio de sesión. Intenta nuevamente en unos minutos.',
  },
});

router.post(
  '/register',
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 150 },
    { field: 'correo', required: true, type: 'email', maxLength: 255 },
    { field: 'password', required: true, type: 'password', minLength: 8, maxLength: 128 },
    { field: 'acepta_terminos', required: true, type: 'boolean' },
    { field: 'acepta_privacidad', required: true, type: 'boolean' },
    { field: 'organizacion_nombre', required: false, type: 'string', maxLength: 150 },
  ]),
  authController.register
);

router.post(
  '/login',
  loginLimiter,
  validateBody([
    { field: 'correo', required: true, type: 'email' },
    { field: 'password', required: true, type: 'string', minLength: 1 },
  ]),
  authController.login
);

router.get('/me', authJwt, authController.me);
router.post('/logout', authJwt, authController.logout);

module.exports = router;
