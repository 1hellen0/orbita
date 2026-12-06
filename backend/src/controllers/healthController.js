const db = require('../config/db');

async function getHealth(req, res, next) {
  try {
    await db.query('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getHealth };
