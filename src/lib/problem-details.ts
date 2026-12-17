import type { ProblemDetails } from "../types/digiyak.ts";

export interface ApiErrorOptions {
  status: number;
  title: string;
  detail: string;
  endpoint?: string;
  isNetworkError?: boolean;
  errorCode?: string;
  fields?: Record<string, string>;
  problem?: ProblemDetails;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly endpoint: string;
  public readonly title: string;
  public readonly detail: string;
  public readonly isNetworkError: boolean;
  public readonly errorCode?: string;
  public readonly fields?: Record<string, string>;
  public readonly problem?: ProblemDetails;

  constructor(options: ApiErrorOptions);
  constructor(status: number, title: string, detail: string, problem?: ProblemDetails);
  constructor(
    statusOrOptions: number | ApiErrorOptions,
    title?: string,
    detail?: string,
    problem?: ProblemDetails
  ) {
    const opts: ApiErrorOptions =
      typeof statusOrOptions === "number"
        ? {
            status: statusOrOptions,
            title: title || `Error ${statusOrOptions}`,
            detail: detail || title || `HTTP ${statusOrOptions}`,
            problem,
          }
        : statusOrOptions;

    super(opts.detail || opts.title || `HTTP ${opts.status}`);
    this.name = "ApiError";
    this.status = opts.status;
    this.endpoint = opts.endpoint || "";
    this.title = opts.title;
    this.detail = opts.detail;
    this.isNetworkError = Boolean(opts.isNetworkError);
    this.errorCode = opts.errorCode || opts.problem?.errorCode;
    this.fields = opts.fields || opts.problem?.fields;
    this.problem = opts.problem;
  }
}

export function createNetworkApiError(endpoint: string, cause?: unknown): ApiError {
  const rawMessage = cause instanceof Error ? cause.message : "";
  const detail = rawMessage
    ? `Unable to reach Digiyak backend (${rawMessage}). Ensure the Spring Boot server is running.`
    : "Unable to reach Digiyak backend. Ensure the Spring Boot server is running.";

  return new ApiError({
    status: 0,
    endpoint,
    title: "Connection Refused",
    detail,
    isNetworkError: true,
    errorCode: "NETWORK_UNREACHABLE",
  });
}

export function parseProblemDetailPayload(
  status: number,
  payload: Partial<ProblemDetails> | string,
  fallbackStatusText = "Request Failed",
  endpoint = ""
): ApiError {
  if (typeof payload === "object" && payload !== null) {
    const title = payload.title || fallbackStatusText || `Error ${status}`;
    const detail = payload.detail || title;
    return new ApiError({
      status,
      endpoint,
      title,
      detail,
      errorCode: payload.errorCode,
      fields: payload.fields,
      problem: {
        status,
        title,
        detail,
        type: payload.type,
        instance: payload.instance,
        errorCode: payload.errorCode,
        fields: payload.fields,
        errors: payload.errors,
        timestamp: payload.timestamp,
      },
    });
  }
  return new ApiError({
    status,
    endpoint,
    title: fallbackStatusText || `HTTP ${status}`,
    detail: payload || `HTTP ${status}`,
  });
}
