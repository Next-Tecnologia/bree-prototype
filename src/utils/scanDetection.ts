import { ScanType } from '../types/multiOperator';

/**
 * Detecta o tipo de código escaneado
 * 
 * @param code - Código escaneado (pode ser badge ou item)
 * @returns Tipo do scan detectado
 */
export function detectScanType(code: string): ScanType {
  if (!code || typeof code !== 'string') {
    return 'unknown';
  }

  const trimmedCode = code.trim();

  // Badge de operador: "OP-001", "OP001", etc.
  // Formato: OP seguido de hífen opcional e 3 ou mais dígitos
  if (/^OP-?\d{3,}$/i.test(trimmedCode)) {
    return 'operator';
  }

  // Núcleo: "55879-01-NUC-0042" ou variações
  // Formato: número-número-NUC-número
  if (/^\d+-\d+-NUC-\d+$/i.test(trimmedCode)) {
    return 'item';
  }

  // Formato alternativo de núcleo: "PI-ITEM/SEQ" (ex: 55879-01/005)
  // Converter para formato padrão se necessário
  if (/^\d+-\d+\/\d+$/.test(trimmedCode)) {
    return 'item';
  }

  return 'unknown';
}

/**
 * Valida se um código de badge é válido
 * 
 * @param code - Código do badge
 * @returns true se válido, false caso contrário
 */
export function isValidBadge(code: string): boolean {
  return detectScanType(code) === 'operator';
}

/**
 * Valida se um código de item é válido
 * 
 * @param code - Código do item
 * @returns true se válido, false caso contrário
 */
export function isValidItem(code: string): boolean {
  return detectScanType(code) === 'item';
}

/**
 * Extrai o número do operador do badge
 * 
 * @param badgeCode - Código do badge (ex: "OP-001")
 * @returns Número do operador ou null se inválido
 */
export function extractOperatorNumber(badgeCode: string): string | null {
  const match = badgeCode.match(/^OP-(\d{3,})$/i);
  return match ? match[1] : null;
}

/**
 * Normaliza código de badge para formato padrão
 * Converte "OP001" para "OP-001" e "op009" para "OP-009"
 * 
 * @param badgeCode - Código do badge
 * @returns Código normalizado no formato OP-XXX
 */
export function normalizeBadgeCode(badgeCode: string): string {
  if (!badgeCode || typeof badgeCode !== 'string') {
    return badgeCode;
  }

  const trimmed = badgeCode.trim();
  
  // Extrair partes: OP + número
  const match = trimmed.match(/^(OP)-?(\d{3,})$/i);
  if (match) {
    // Retornar sempre no formato OP-XXX (maiúsculo com hífen)
    return `OP-${match[2]}`;
  }

  return badgeCode;
}

/**
 * Normaliza código de item para formato padrão
 * Converte "55879-01/005" para "55879-01-NUC-005"
 * 
 * @param itemCode - Código do item
 * @returns Código normalizado
 */
export function normalizeItemCode(itemCode: string): string {
  // Se já está no formato padrão, retornar
  if (/^\d+-\d+-NUC-\d+$/i.test(itemCode)) {
    return itemCode;
  }

  // Converter formato PI-ITEM/SEQ para PI-ITEM-NUC-SEQ
  const match = itemCode.match(/^(\d+)-(\d+)\/(\d+)$/);
  if (match) {
    const [, pi, item, seq] = match;
    // Pad sequence com zeros à esquerda para 4 dígitos
    const paddedSeq = seq.padStart(4, '0');
    return `${pi}-${item}-NUC-${paddedSeq}`;
  }

  return itemCode;
}

/**
 * Debounce para evitar scans duplicados muito rápidos
 */
let lastScanTime = 0;
let lastScanCode = '';

export function shouldProcessScan(code: string, debounceMs: number = 300): boolean {
  const now = Date.now();
  
  // Se é o mesmo código e foi muito recente, ignorar
  if (code === lastScanCode && (now - lastScanTime) < debounceMs) {
    return false;
  }

  lastScanTime = now;
  lastScanCode = code;
  return true;
}

/**
 * Reset do debounce (útil para testes)
 */
export function resetScanDebounce(): void {
  lastScanTime = 0;
  lastScanCode = '';
}
