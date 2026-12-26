export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const normalizeErrorMessage = (err: unknown): string => {
  if (!err) return 'Ocurrió un error inesperado al procesar la solicitud.';

  const errObj = typeof err === 'object' ? (err as { message?: string; name?: string }) : null;
  const rawMessage = typeof err === 'string' ? err : (errObj?.message || '');
  const lowerMsg = rawMessage.toLowerCase();
  const name = errObj?.name || '';

  if (
    lowerMsg.includes('network request failed') ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('failed to connect') ||
    lowerMsg.includes('connectexception') ||
    lowerMsg.includes('econnrefused') ||
    lowerMsg.includes('enotfound') ||
    lowerMsg.includes('ehostunreach') ||
    lowerMsg.includes('networkerror') ||
    lowerMsg.includes('java.net') ||
    lowerMsg.includes('faildfetch') ||
    lowerMsg.includes('connection refused') ||
    name === 'TypeError'
  ) {
    return 'No se pudo conectar con el servidor. Verifica tu conexión a internet o que el servidor esté activo.';
  }

  if (
    name === 'AbortError' ||
    lowerMsg.includes('aborted') ||
    lowerMsg.includes('timeout') ||
    lowerMsg.includes('sockettimeoutexception')
  ) {
    return 'La solicitud tardó demasiado tiempo en responder. Por favor, intenta de nuevo.';
  }

  if (
    lowerMsg.includes('<html') ||
    lowerMsg.includes('<!doctype') ||
    lowerMsg.includes('<body') ||
    lowerMsg.includes('<head')
  ) {
    return 'El servidor no está disponible en este momento. Por favor, intenta más tarde.';
  }

  if (
    lowerMsg.includes('.cs:line') ||
    lowerMsg.includes('stacktrace') ||
    lowerMsg.includes('system.exception') ||
    lowerMsg.includes('at microsoft.aspnetcore')
  ) {
    return 'El servidor encontró un error interno al procesar la solicitud.';
  }

  return rawMessage || 'Ocurrió un error inesperado al comunicarse con el servidor.';
};

export const handleResponse = async (response: Response) => {
  const text = await response.text();

  if (!response.ok) {
    let errorMessage = '';
    const retryAfterHeader = response.headers?.get?.('Retry-After');
    const retryAfterSeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) : undefined;
    const validRetryAfter = retryAfterSeconds && !Number.isNaN(retryAfterSeconds) ? retryAfterSeconds : undefined;

    if (text) {
      try {
        const errorData = JSON.parse(text);
        if (errorData.errors && typeof errorData.errors === 'object') {
          const firstErrorKey = Object.keys(errorData.errors)[0];
          if (
            firstErrorKey &&
            Array.isArray(errorData.errors[firstErrorKey]) &&
            errorData.errors[firstErrorKey].length > 0
          ) {
            errorMessage = errorData.errors[firstErrorKey][0];
          } else {
            errorMessage = errorData.detail || errorData.content?.message || errorData.message || errorData.title;
          }
        } else {
          errorMessage = errorData.detail || errorData.content?.message || errorData.message || errorData.title;
        }
      } catch {
        // text is not JSON (e.g. HTML or plain text)
      }
    }

    if (!errorMessage) {
      if (response.status === 400) {
        errorMessage = 'Los datos proporcionados no son válidos.';
      } else if (response.status === 401) {
        errorMessage = 'Credenciales incorrectas o sesión no autorizada.';
      } else if (response.status === 403) {
        errorMessage = 'No tienes permiso para realizar esta acción.';
      } else if (response.status === 404) {
        errorMessage = 'El recurso solicitado no fue encontrado.';
      } else if (response.status === 409) {
        errorMessage = 'El registro ya existe o genera un conflicto.';
      } else if (response.status === 422) {
        errorMessage = 'No se pudo procesar la solicitud con los datos enviados.';
      } else if (response.status === 429) {
        errorMessage = validRetryAfter
          ? `Demasiadas solicitudes. Intenta de nuevo en ${validRetryAfter} segundos.`
          : 'Demasiadas solicitudes. Espera un momento antes de reintentar.';
      } else if (response.status >= 500) {
        errorMessage = `Error del servidor (${response.status}). Por favor intenta más tarde.`;
      } else {
        errorMessage = `Error de servidor (${response.status})`;
      }
    } else if (response.status === 429 && validRetryAfter && !errorMessage.includes(`${validRetryAfter}`)) {
      errorMessage = `${errorMessage} (${validRetryAfter}s)`;
    }

    throw new ApiError(normalizeErrorMessage(errorMessage), response.status, validRetryAfter);
  }

  if (!text) return null;

  try {
    const data = JSON.parse(text);
    return data.content !== undefined ? data.content : data;
  } catch {
    return text;
  }
};
