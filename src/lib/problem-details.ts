import type { ProblemDetails } from "../types/digiyak.ts";

export class ApiError extends Error {
  public readonly status: number;
  public readonly title: string;
  public readonly detail: string;
  public readonly problem?: ProblemDetails;

  constructor(status: number, title: string, detail: string, problem?: ProblemDetails) {
    super(detail || title || `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.problem = problem;
  }
}

export function parseProblemDetailPayload(
  status: number,
  payload: Partial<ProblemDetails> | string,
  fallbackStatusText = "Request Failed"
): ApiError {
  if (typeof payload === "object" && payload !== null) {
    const title = payload.title || `Error ${status}`;
    const detail = payload.detail || title;
    return new ApiError(status, title, detail, {
      status,
      title,
      detail,
      type: payload.type,
      instance: payload.instance,
      errors: payload.errors,
    });
  }
  return new ApiError(status, fallbackStatusText, payload || `HTTP ${status}`);
}
