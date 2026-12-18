// Чистые функции для индикаторов PvP: список активных комнат (Test 16) и
// непрочитанные сообщения чата (Test 17).
// Используются в App.tsx (подсветка кнопки PvP) и Header.tsx.
// Без внешних зависимостей — по образцу hintUtils.ts.
import { ActiveRoomInfo, ChatMessage } from '../types';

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

// ---- Непрочитанные сообщения чата (индикатор на кнопке PvP) ----------------

// Новые сообщения, появившиеся после уже виденной длины ленты.
// Устойчиво к случаям, когда лента короче запомненной (сменили комнату) или
// длина отрицательная/нечисловая.
export function newChatMessages(prevLen: number, chat: ChatMessage[]): ChatMessage[] {
  const list = Array.isArray(chat) ? chat : [];
  const from = Number.isFinite(prevLen) && prevLen > 0 ? Math.min(Math.floor(prevLen), list.length) : 0;
  return list.slice(from);
}

// Считаем только реальные входящие: свои сообщения и системные баннеры («Система»)
// не должны поднимать счётчик непрочитанных — как в мессенджерах.
export function countUnreadFromOthers(messages: ChatMessage[], myName: string | null | undefined): number {
  const me = (myName || '').trim();
  return (messages || []).filter(
    m => !!m && m.sender !== 'Система' && (!me || m.sender !== me)
  ).length;
}

// Имя отправителя последнего непрочитанного входящего сообщения (или null).
export function lastUnreadSender(messages: ChatMessage[], myName: string | null | undefined): string | null {
  const me = (myName || '').trim();
  const incoming = (messages || []).filter(
    m => !!m && m.sender !== 'Система' && (!me || m.sender !== me)
  );
  return incoming.length > 0 ? incoming[incoming.length - 1].sender : null;
}

// Текст всплывающего уведомления о новом сообщении.
export function formatChatToast(sender: string | null | undefined): string {
  const name = (sender || '').trim();
  return name ? `💬 Новое сообщение от "${name}"` : '💬 Новое сообщение в чате комнаты';
}

// Компактный бейдж-счётчик, как в Telegram: свыше 99 показываем «99+».
export function formatUnreadBadge(count: number): string {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (n <= 0) return '';
  return n > 99 ? '99+' : String(n);
}
