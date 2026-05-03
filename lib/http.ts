import { ZodError } from "zod";

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, { status: 200, ...init });
}

export function jsonCreated<T>(data: T): Response {
  return Response.json(data, { status: 201 });
}

export function jsonError(message: string, status = 400, details?: unknown): Response {
  return Response.json(
    {
      error: message,
      details,
    },
    { status },
  );
}

export function parseBodyError(error: unknown): Response {
  if (error instanceof ZodError) {
    return jsonError("Validation error", 422, error.flatten());
  }

  if (error instanceof Error) {
    return jsonError(error.message, 400);
  }

  return jsonError("Invalid request", 400);
}
