export function apiError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function apiOk<T>(data: T, status = 200) {
  return Response.json(data, { status });
}
