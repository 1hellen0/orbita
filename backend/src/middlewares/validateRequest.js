const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_REGEX.test(value.trim());
}

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function isValidPassword(value, minLength = 8) {
  return typeof value === 'string' && value.length >= minLength;
}

function isValidEnum(value, allowedValues) {
  return Array.isArray(allowedValues) && allowedValues.includes(value);
}

function validateBody(rules) {
  return (req, res, next) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const rule of rules) {
      const { field, required, type, minLength, maxLength, enumValues } = rule;
      const value = body[field];
      const isEmpty =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim() === '');

      if (required && isEmpty) {
        errors.push(`El campo '${field}' es obligatorio.`);
        continue;
      }

      if (isEmpty) {
        continue;
      }

      if (type === 'email' && !isValidEmail(value)) {
        errors.push(`El campo '${field}' debe ser un correo electrónico válido.`);
      } else if (type === 'uuid' && !isValidUuid(value)) {
        errors.push(`El campo '${field}' debe ser un UUID válido.`);
      } else if (type === 'password' && !isValidPassword(value, minLength || 8)) {
        errors.push(
          `El campo '${field}' debe tener al menos ${minLength || 8} caracteres.`
        );
      } else if (type === 'boolean' && typeof value !== 'boolean') {
        errors.push(`El campo '${field}' debe ser booleano.`);
      } else if (type === 'string' && typeof value !== 'string') {
        errors.push(`El campo '${field}' debe ser una cadena de texto.`);
      }

      if (typeof value === 'string') {
        if (minLength && type !== 'password' && value.trim().length < minLength) {
          errors.push(
            `El campo '${field}' debe tener al menos ${minLength} caracteres.`
          );
        }
        if (maxLength && value.length > maxLength) {
          errors.push(
            `El campo '${field}' no puede exceder ${maxLength} caracteres.`
          );
        }
      }

      if (enumValues && !isValidEnum(value, enumValues)) {
        errors.push(
          `El campo '${field}' debe ser uno de: ${enumValues.join(', ')}.`
        );
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Datos de entrada inválidos.',
        details: errors,
      });
    }

    return next();
  };
}

module.exports = {
  isValidEmail,
  isValidUuid,
  isValidPassword,
  isValidEnum,
  validateBody,
};
