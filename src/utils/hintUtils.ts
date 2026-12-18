// Чистые форматтеры для фиксации факта использования подсказки.
// Используются в server.ts (системное сообщение в чат), в App.tsx (история
// ходов) и покрыты встроенным тестом. Без внешних зависимостей.

export function formatHintChatNotice(playerName: string, count: number): string {
  const safeName = typeof playerName === 'string' && playerName.trim() ? playerName.trim() : 'Игрок';
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;
  return `💡 ${safeName} использовал подсказку (${safeCount}).`;
}

export function formatHintBreakdown(word: string, score: number, count?: number): string {
  const upper = typeof word === 'string' ? word.trim().toUpperCase() : '';
  const prefix = typeof count === 'number' && count > 0 ? `Подсказка №${Math.floor(count)}` : 'Подсказка';
  if (!upper) return prefix;
  const safeScore = Number.isFinite(score) ? Number(score) : 0;
  return `${prefix}: предложен ход «${upper}» на ${safeScore} очков`;
}
