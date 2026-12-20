export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const payload = {
    error: err.message || 'Internal server error',
    code: err.code || 'INTERNAL_ERROR',
  };
  if (process.env.NODE_ENV !== 'production' && status >= 500) {
    console.error('[API Error]', err);
  }
  res.status(status).json(payload);
}

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND' });
}
