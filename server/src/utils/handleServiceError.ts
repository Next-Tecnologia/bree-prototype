/**
 * Utilitário para tratamento padronizado de erros em services.
 * Uso: throw handleServiceError(error, 'Operação X');
 */

export function handleServiceError(err: unknown, context?: string): Error {
  const message = err instanceof Error ? err.message : String(err);
  const prefix = context ? `${context}: ` : '';
  return new Error(prefix + message);
}
