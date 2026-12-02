const multer = require('multer');

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: [413, 'Each PDF must be 5 MB or smaller.'],
  LIMIT_FILE_COUNT: [400, 'You can upload at most 20 CVs at once.'],
  LIMIT_UNEXPECTED_FILE: [400, 'Unexpected file field, or more than 20 CVs were uploaded.'],
};

/** Turns upload and other errors into JSON responses instead of an HTML error page. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const [status, message] = MULTER_MESSAGES[err.code] || [400, err.message];
    return res.status(status).json({ error: message });
  }
  if (err.code === 'INVALID_FILE_TYPE') {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  console.error('Unhandled error:', err);
  return res.status(err.status || 500).json({ error: 'Something went wrong. Please try again.' });
}

module.exports = errorHandler;
