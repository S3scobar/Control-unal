/** Sin tildes ni mayúsculas, para buscar y comparar */
export const plano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
