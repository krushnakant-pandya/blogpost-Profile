/** Error carrying the API's ProblemDetails (title/detail/validation errors). */
export class ApiError extends Error {
  status: number
  title: string
  errors?: Record<string, string[]>
  constructor(status: number, title: string, detail?: string, errors?: Record<string, string[]>) {
    const validation = errors ? Object.values(errors).flat().join(' ') : ''
    super(detail || validation || title)
    this.status = status
    this.title = title
    this.errors = errors
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

function withQuery(path: string, query?: Query) {
  if (!query) return path
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  const s = qs.toString()
  return s ? `${path}?${s}` : path
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  let res: Response
  try {
    res = await fetch(withQuery(`/api${path}`, query), {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Network error', 'Cannot reach the API. Is the backend running on http://localhost:5180?')
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  const data = text ? JSON.parse(text) : undefined
  if (!res.ok) {
    throw new ApiError(res.status, data?.title ?? res.statusText, data?.detail, data?.errors)
  }
  return data as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, body, query),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  del: <T = void>(path: string, query?: Query) => request<T>('DELETE', path, undefined, query),
}
