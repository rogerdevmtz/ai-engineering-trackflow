export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("Falta configurar NEXT_PUBLIC_API_URL.");
  let response: Response;
  try {
    response = await fetch(base + path, { ...options, cache: "no-store",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error("No se pudo conectar con la API. Comprueba la conexión e inténtalo de nuevo.");
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error("El registro solicitado no está disponible.");
    if (response.status === 409) throw new Error("Ya existe un registro con esos datos.");
    if (response.status === 422) throw new Error("La API rechazó los datos. Revisa los campos e inténtalo de nuevo.");
    throw new Error(`La API devolvió un error (${response.status}). Inténtalo de nuevo.`);
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export function webUrl(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
