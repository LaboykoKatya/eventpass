// Помилка з HTTP-кодом, яку обробник помилок перетворює на JSON-відповідь
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Обгортка для async-обробників Express: передає помилки в next()
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
