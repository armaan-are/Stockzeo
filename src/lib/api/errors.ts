export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, status = 400, code = "invalid_request") {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.status = status;
  }
}

export function requestError(message: string, status = 400, code?: string) {
  return new ApiRequestError(message, status, code);
}
