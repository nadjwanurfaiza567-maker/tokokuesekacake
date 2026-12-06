function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === 'MulterError') {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      error: {
        code: error.code,
        message: tooLarge ? 'Ukuran gambar maksimal 5 MB.' : 'Upload gambar tidak valid.'
      }
    });
  }
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Data dengan nilai tersebut sudah ada.' } });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: { code: 'RELATION_CONFLICT', message: 'Data masih digunakan oleh data lain.' } });
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error(error);
  return res.status(status).json({
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message
    }
  });
}

module.exports = { errorHandler, notFound };
