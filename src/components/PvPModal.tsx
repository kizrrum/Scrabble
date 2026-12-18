import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Users, Copy, Check, QrCode, LogOut, Send, MessageSquare, Play, Sparkles, Tv, Eye } from 'lucide-react';
import { PvPRoomState, ActiveRoomInfo } from '../types';

interface PvPModalProps {
  isOpen: boolean;
  onClose: () => void;
  pvpState: PvPRoomState | null;
  activeRooms?: ActiveRoomInfo[];
  serverUrl?: string;
  onUpdateServerUrl?: (url: string) => void;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onSpectateRoom: (code: string) => void;
  onSendChat: (text: string) => void;
  onLeavePvP: () => void;
  connectionError: string | null;
}

export const PvPModal: React.FC<PvPModalProps> = ({
  isOpen,
  onClose,
  pvpState,
  activeRooms: activeRoomsProp,
  serverUrl,
  onUpdateServerUrl,
  onCreateRoom,
  onJoinRoom,
  onSpectateRoom,
  onSendChat,
  onLeavePvP,
  connectionError
}) => {
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('erudit_player_name') || 'Игрок 1');
  const [tempServerUrl, setTempServerUrl] = useState(() => serverUrl || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3002'));
  const [inputCode, setInputCode] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  // Список комнат приходит из App (push через socket + fallback-опрос).
  // Локальный state остаётся как запасной источник, если проп не передан.
  const [localRooms, setLocalRooms] = useState<ActiveRoomInfo[]>([]);
  const activeRooms = activeRoomsProp ?? localRooms;
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [lanIp, setLanIp] = useState<string>('');
  const [lanPort, setLanPort] = useState<string>('');

  // Background polling for active rooms when modal is open and not in active room.
  // Используется только как запасной вариант, если список не передан из App.
  useEffect(() => {
    if (activeRoomsProp) return;
    if (!isOpen || pvpState) return;

    const fetchRooms = () => {
      fetch('/api/rooms')
        .then(res => res.json())
        .then(data => {
          if (data && Array.isArray(data.rooms)) {
            setLocalRooms(data.rooms);
          }
        })
        .catch(() => {});
    };

    fetchRooms();
    const interval = setInterval(fetchRooms, 3000);
    return () => clearInterval(interval);
  }, [isOpen, pvpState, activeRoomsProp]);

  useEffect(() => {
    fetch('/api/network-ip')
      .then(res => res.json())
      .then(data => {
        if (data.ip && data.ip !== 'localhost' && data.ip !== '127.0.0.1') {
          const detectedPort = data.port ? String(data.port) : '3002';
          setLanIp(data.ip);
          setLanPort(detectedPort);
          setTempServerUrl(prev => {
            if (!prev || prev.includes('localhost') || prev.includes('127.0.0.1')) {
              return `http://${data.ip}:${detectedPort}`;
            }
            return prev;
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (serverUrl) {
      setTempServerUrl(serverUrl);
    }
  }, [serverUrl]);

  useEffect(() => {
    localStorage.setItem('erudit_player_name', playerName);
  }, [playerName]);

  // Build the invitation link. On a real (public) host we MUST share the exact
  // origin the user is browsing (e.g. https://murrzik.com) — never the internal
  // LAN/CGNAT IP that /api/network-ip may report (e.g. 100.73.147.13). The
  // detected LAN IP is only useful when running locally (localhost), where it
  // lets phones on the same network reach the dev server.
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(currentOrigin);
  const lanHost = lanIp ? `http://${lanIp}${lanPort ? `:${lanPort}` : ''}` : '';
  const shareHost = isLocalOrigin ? (lanHost || currentOrigin) : currentOrigin;
  const roomUrl = pvpState?.code
    ? `${shareHost}${window.location.pathname}?room=${pvpState.code}`
    : '';

  // Generate QR Code when room code is active
  useEffect(() => {
    if (pvpState?.code && roomUrl) {
      QRCode.toDataURL(roomUrl, { width: 200, margin: 2 })
        .then(url => setQrDataUrl(url))
        .catch(err => console.error('QR code generation error:', err));
    }
  }, [pvpState?.code, roomUrl]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [pvpState?.chat]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    if (!roomUrl) return;
    navigator.clipboard.writeText(roomUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-amber-50 border-2 border-amber-900/30 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-amber-900 text-amber-50 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-amber-300" />
            <div>
              <h2 className="text-xl font-bold tracking-tight">PvP Сетевой Режим (Socket.io)</h2>
              <p className="text-xs text-amber-200">Играйте в Эрудит с соперником в реальном времени</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-amber-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-amber-800"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {connectionError && (
            <div className="p-3 bg-red-100 border border-red-300 text-red-800 text-xs rounded-xl">
              ⚠️ {connectionError}
            </div>
          )}

          {!pvpState ? (
            /* Lobby Form: Create or Join */
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold text-amber-900 uppercase tracking-wider mb-2">
                  Ваше игровое имя
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Введите имя..."
                  className="w-full px-4 py-2.5 bg-white border-2 border-amber-200 rounded-xl text-amber-900 font-medium focus:outline-none focus:border-amber-600 shadow-sm"
                />
              </div>

              {/* Server URL Input */}
              <div className="p-3 bg-amber-100/60 border border-amber-300 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-950">
                  <span>Адрес сервера (Socket.io)</span>
                  <span className="text-[10px] text-amber-700 font-normal">
                    {connectionError ? '🔴 Не подключен' : '🟢 Подключен'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempServerUrl}
                    onChange={(e) => setTempServerUrl(e.target.value)}
                    placeholder="http://localhost:3002"
                    className="flex-1 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-mono text-amber-900 focus:outline-none focus:border-amber-600"
                  />
                  <button
                    onClick={() => {
                      const url = (tempServerUrl || '').trim();
                      if (onUpdateServerUrl) {
                        onUpdateServerUrl(url);
                      }
                    }}
                    className="px-3 py-1.5 bg-amber-800 hover:bg-amber-900 text-amber-50 text-xs font-semibold rounded-lg shadow-sm transition-all"
                  >
                    Обновить
                  </button>
                </div>
                <p className="text-[11px] text-amber-800/80 leading-tight">
                  Для локальной сетевой игры запустите <code className="bg-amber-200/80 px-1 rounded text-amber-950 font-mono">npm run dev</code> на вашем компьютере.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Create Room Box */}
                <div className="p-4 bg-amber-100/70 border border-amber-300/60 rounded-2xl flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-bold text-amber-950 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" /> Создать комнату
                    </h3>
                    <p className="text-xs text-amber-800 mt-1">
                      Создать новую игру и пригласить друга по коду или QR-ссылке.
                    </p>
                  </div>
                  <button
                    onClick={() => onCreateRoom(playerName || 'Игрок 1')}
                    className="w-full py-2.5 px-4 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" /> Создать
                  </button>
                </div>

                {/* Join Room Box */}
                <div className="p-4 bg-amber-100/70 border border-amber-300/60 rounded-2xl flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-bold text-amber-950 flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-600" /> Войти по коду
                    </h3>
                    <input
                      type="text"
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                      placeholder="Код (например, PVP-X9Z8)"
                      className="w-full mt-2 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-amber-900 text-xs uppercase font-mono tracking-wider focus:outline-none focus:border-amber-600"
                    />
                  </div>
                  <button
                    onClick={() => onJoinRoom(inputCode, playerName || 'Игрок 2')}
                    disabled={!inputCode.trim()}
                    className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold rounded-xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-2"
                  >
                    Войти
                  </button>
                </div>
              </div>

              {/* Active Rooms List (Live Spectate & Join) */}
              <div className="p-4 bg-amber-100/80 border border-amber-300 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                  <h3 className="font-bold text-amber-950 flex items-center gap-2 text-sm">
                    <Tv className="w-4 h-4 text-amber-700" /> Активные комнаты
                    <span className="text-[10px] font-normal text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-full">
                      обновляется live
                    </span>
                  </h3>
                  <span className="text-xs text-amber-800 font-semibold">
                    Всего: {activeRooms.length}
                  </span>
                </div>

                {activeRooms.length === 0 ? (
                  <p className="text-xs text-amber-700 italic text-center py-3">
                    Сейчас нет активных комнат. Создайте первую!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {activeRooms.map((room) => (
                      <div
                        key={room.code}
                        className="bg-white border border-amber-200/80 rounded-xl p-2.5 flex items-center justify-between gap-3 shadow-sm hover:border-amber-400 transition-all"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs bg-amber-200/70 text-amber-950 px-1.5 py-0.5 rounded">
                              {room.code}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                room.status === 'waiting'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {room.status === 'waiting' ? 'Ожидание P2' : 'В процессе'}
                            </span>
                          </div>

                          <div className="text-xs text-amber-900 mt-1 font-medium truncate">
                            <span className="font-semibold">{room.p1Name}</span> ({room.p1Score}) vs{' '}
                            <span className="font-semibold">{room.p2Name}</span> ({room.p2Score})
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {room.status === 'waiting' && (
                            <button
                              onClick={() => onJoinRoom(room.code, playerName || 'Игрок 2')}
                              className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-all shadow-sm flex items-center gap-1"
                            >
                              Играть
                            </button>
                          )}
                          <button
                            onClick={() => onSpectateRoom(room.code)}
                            className="px-2.5 py-1.5 bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold rounded-lg transition-all shadow-sm flex items-center gap-1"
                            title="Смотреть игру в прямом эфире"
                          >
                            <Eye className="w-3.5 h-3.5" /> Смотреть
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Active Room Details & Chat */
            <div className="space-y-5">
              {/* Room Code Banner */}
              <div className="p-4 bg-amber-100 border border-amber-300 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-800 font-medium">Код комнаты:</div>
                  <div className="text-2xl font-black font-mono tracking-widest text-amber-950">
                    {pvpState.code}
                  </div>
                  <div className="text-xs text-amber-700 mt-0.5">
                    {pvpState.myRole === 'spectator'
                      ? '👁️ Режим зрителя (прямая трансляция)'
                      : pvpState.status === 'waiting'
                      ? '⏳ Ожидание подключения соперника...'
                      : '🟢 Соперник подключен, игра идет!'}
                  </div>
                </div>

                {qrDataUrl && (
                  <div className="flex flex-col items-center">
                    <img src={qrDataUrl} alt="QR Code" className="w-24 h-24 border rounded-lg bg-white p-1 shadow-sm" />
                    <span className="text-[10px] text-amber-800 mt-1 flex items-center gap-1">
                      <QrCode className="w-3 h-3" /> Сканируйте для входа
                    </span>
                  </div>
                )}
              </div>

              {/* Share URL Box */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={roomUrl}
                  className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs font-mono text-amber-900 truncate focus:outline-none"
                />
                <button
                  onClick={handleCopyLink}
                  className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Скопировано!' : 'Копировать'}
                </button>
              </div>

              {/* Chat Section */}
              <div className="border border-amber-300/80 rounded-2xl bg-amber-50/50 p-3 space-y-3">
                <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5 border-b border-amber-200 pb-2">
                  <MessageSquare className="w-4 h-4 text-amber-700" /> Чат комнаты
                </div>

                <div className="h-40 overflow-y-auto space-y-2 pr-1 text-xs">
                  {pvpState.chat.length === 0 ? (
                    <div className="text-amber-600 italic text-center py-4">Нет сообщений</div>
                  ) : (
                    pvpState.chat.map((msg, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-xl max-w-[85%] ${
                          msg.sender === 'Система'
                            ? 'bg-amber-200/60 text-amber-950 font-medium text-center mx-auto text-[11px]'
                            : msg.sender === (pvpState.myRole === 'p1' ? pvpState.p1?.name : pvpState.p2?.name)
                            ? 'bg-amber-800 text-amber-50 ml-auto'
                            : 'bg-white border border-amber-200 text-amber-900 mr-auto'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 mb-0.5">
                          <span className="font-bold">{msg.sender}</span>
                          <span>{msg.timestamp}</span>
                        </div>
                        <div>{msg.text}</div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendChatSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Написать сообщение..."
                    className="flex-1 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs text-amber-900 focus:outline-none focus:border-amber-600"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center transition-all"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  onClick={onLeavePvP}
                  className="px-4 py-2 bg-red-100 hover:bg-red-200 text-red-800 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 border border-red-300"
                >
                  <LogOut className="w-3.5 h-3.5" /> Покинуть сессию
                </button>
                <button
                  onClick={onClose}
                  className="px-5 py-2 bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                >
                  Вернуться к доске
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
