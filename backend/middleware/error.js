const multer = require('multer');
const config = require('../config');

const notFound = (req, res) => res.status(404).json({ error: 'Not found', path: req.originalUrl });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  let details = err.details;
  if (err instanceof multer.MulterError) { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message; }
  else if (err.type === 'entity.parse.failed') { status = 400; message = 'Malformed JSON body'; }
  else if (err.type === 'entity.too.large') { status = 413; message = 'Request body too large'; }
  else if (err.code === 'ER_DUP_ENTRY') { status = 409; message = 'A record with this value already exists'; }
  else if (err.code === 'ER_NO_REFERENCED_ROW_2') { status = 422; message = 'Referenced record does not exist'; }
  else if (err.code === 'ER_ROW_IS_REFERENCED_2') { status = 409; message = 'Record is in use and cannot be deleted'; }
  if (status >= 500) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
    if (config.isProd) message = 'Internal server error';
  }
  res.status(status).json({ error: message, ...(details ? { details } : {}) });
};
module.exports = { notFound, errorHandler };
