// Чистые функции для индикатора PvP-комнат в одиночном режиме.
// Используются в App.tsx (подсветка кнопки) и покрыты Test 16.
// Без внешних зависимостей — по образцу hintUtils.ts.
import { ActiveRoomInfo } from '../types';

// Коды комнат, которых раньше не было (или которые снова стали доступны).
export function diffNewRoomCodes(prev: ActiveRoomInfo[], next: ActiveRoomInfo[]): string[] {
  const known = new Set((prev || []).map(r => r.code));
  return (next || []).filter(r => !known.has(r.code)).map(r => r.code);
}

// Комнаты, которые должны «мигнуть»: новые, а также те, что из ожидания
// перешли в активную игру (стала полной — можно смотреть).
export function diffFlashRoomCodes(prev: ActiveRoomInfo[], next: ActiveRoomInfo[]): string[] {
  const prevByCode = new Map((prev || []).map(r => [r.code, r]));
  const flashed: string[] = [];

  for (const room of next || []) {
    const before = prevByCode.get(room.code);
    if (!before) {
      flashed.push(room.code);
      continue;
    }
    if (before.status === 'waiting' && room.status === 'active') {
      flashed.push(room.code);
    }
  }

  return flashed;
}

// Показывать ли комнату как доступную для просмотра.
export function isSpectatable(room: ActiveRoomInfo): boolean {
  if (!room) return false;
  if (typeof room.spectatable === 'boolean') return room.spectatable;
  return room.status !== 'finished';
}

export function hasSpectatableRooms(rooms: ActiveRoomInfo[]): boolean {
  return (rooms || []).some(isSpectatable);
}

// Текст кнопки PvP: «PvP · 2» когда есть комнаты, иначе «PvP Онлайн».
export function formatRoomsBadge(count: number): string {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return safeCount > 0 ? `PvP · ${safeCount}` : 'PvP Онлайн';
}
