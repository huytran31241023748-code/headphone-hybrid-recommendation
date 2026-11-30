import { AppError, NotImplementedError } from '../utils/errors.js';

export function errorHandler(error, _req, res, _next) {
  if (error instanceof NotImplementedError) {
    return res.status(501).json({ success: false, error: { code: error.code, message: error.message } });
  }
  if (error instanceof AppError) {
    return res.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
  }
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return res.status(error.status || 400).json({ success: false, error: { code: 'INVALID_BODY', message: 'Nội dung yêu cầu không hợp lệ.' } });
  }
  // Do not return SQL, stack traces, passwords, or raw request bodies to the client.
  console.error(error.name || 'Error', error.code || 'INTERNAL_ERROR');
  return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Có lỗi xử lý. Vui lòng thử lại.' } });
}
