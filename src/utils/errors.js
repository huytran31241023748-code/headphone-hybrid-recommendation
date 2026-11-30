export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Pure modules can use this error without depending on Express or HTTP.
export class NotImplementedError extends Error {
  constructor(component) {
    super(`Phần ${component} chưa được triển khai trong bộ khung.`);
    this.code = 'NOT_IMPLEMENTED';
    this.component = component;
  }
}
