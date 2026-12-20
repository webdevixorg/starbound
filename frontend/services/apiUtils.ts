export function extractApiError(
  err: unknown,
  fallback = 'Request failed. Please try again.',
): string {
  const e = err as {
    response?: { data?: { detail?: string; error?: string; message?: string } | Record<string, unknown> };
    message?: string;
  };
  const data = e?.response?.data;
  if (data && typeof data === 'object') {
    if (typeof (data as { detail?: unknown }).detail === 'string') {
      return (data as { detail: string }).detail;
    }
    if (typeof (data as { error?: unknown }).error === 'string') {
      return (data as { error: string }).error;
    }
    const entries = Object.entries(data);
    if (entries.length > 0) {
      const [key, val] = entries[0];
      if (Array.isArray(val) && val.length > 0) {
        return `${key}: ${String(val[0])}`;
      }
      if (typeof val === 'string') {
        return `${key}: ${val}`;
      }
    }
  }
  return e?.message || fallback;
}

export function unwrapList<T>(data: T[] | { results?: T[] }): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}
