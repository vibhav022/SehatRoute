export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 500
        ? 'Backend server unavailable or returned 500 — ensure the API server on port 4000 is running.'
        : `Request failed (${res.status})`;
    throw new ApiError(data.error || fallback, res.status);
  }
  return data as T;
}
