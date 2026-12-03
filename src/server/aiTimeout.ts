/**
 * Server-side timeout wrapper ensuring backend AI integration calls do not hang
 * indefinitely and return clean Spanish timeout errors.
 */
export class ServerTimeoutError extends Error {
  constructor(message = 'El servicio de IA tardó más de lo esperado en responder.') {
    super(message);
    this.name = 'ServerTimeoutError';
  }
}

export async function withServerTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'El servidor de IA superó el tiempo máximo de espera. Intenta de nuevo con una consulta más breve.'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ServerTimeoutError(timeoutMessage));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
