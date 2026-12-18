import React from 'react';
import { Info, X, Github, Scale, Heart, Cpu, RefreshCw, Database, Copy, Check } from 'lucide-react';
import { describeInstallMethod, type ServerVersionInfo } from '../utils/versionUtils';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Сведения, отданные сервером (null — сервер недоступен или старый). */
  serverInfo?: ServerVersionInfo | null;
  /** Версия, зашитая в текущий бандл. */
  clientVersion: string;
  clientBuildTime?: string | null;
  updateAvailable?: boolean;
  onReload?: () => void;
}

const AUTHOR = 'kizrrum';
const REPO_URL = 'https://github.com/kizrrum/Scrabble';
const LICENSE_URL = 'https://github.com/kizrrum/Scrabble/blob/main/LICENSE';

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString([], { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  serverInfo,
  clientVersion,
  clientBuildTime,
  updateAvailable = false,
  onReload,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const installMethod = serverInfo?.installMethod;
  const updateCommand = serverInfo?.updateCommand;

  const copyCommand = async () => {
    if (!updateCommand) return;
    try {
      await navigator.clipboard.writeText(updateCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Буфер обмена может быть недоступен (http без https) — просто не мешаем.
    }
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden text-amber-100">
        {/* Header */}
        <div className="p-4 bg-amber-900/80 border-b border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-amber-50 leading-none">
              О программе
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-300 hover:text-amber-100 hover:bg-amber-800/60"
            title="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-3.5 text-xs leading-relaxed flex-1 text-amber-200/90">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-amber-950 font-black text-2xl shadow-md border border-amber-300/60 shrink-0">
              Э
            </div>
            <div>
              <div className="font-bold text-amber-50 text-sm leading-tight">
                Эрудит — Scrabble на русском
              </div>
              <div className="text-[11px] text-amber-300/80">
                Версия {clientVersion} · ИИ и PvP по локальной сети
              </div>
            </div>
          </div>

          {/* Version / update */}
          <div className="bg-amber-900/40 p-3 rounded-xl border border-amber-800/60 space-y-2">
            <div className="font-bold text-amber-100 text-xs flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-amber-400" />
              <span>Версия и обновление</span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
              <dt className="text-amber-300/70">Клиент</dt>
              <dd className="font-mono">{clientVersion} · {formatWhen(clientBuildTime)}</dd>
              <dt className="text-amber-300/70">Сервер</dt>
              <dd className="font-mono">
                {serverInfo ? `${serverInfo.version} · ${formatWhen(serverInfo.serverBuildTime)}` : 'недоступен'}
              </dd>
              <dt className="text-amber-300/70">Установка</dt>
              <dd>{installMethod ? describeInstallMethod(installMethod) : '—'}</dd>
              {serverInfo?.commit && (
                <>
                  <dt className="text-amber-300/70">Коммит</dt>
                  <dd className="font-mono">{serverInfo.commit}{serverInfo.branch ? ` (${serverInfo.branch})` : ''}</dd>
                </>
              )}
            </dl>

            {updateAvailable ? (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-emerald-300">
                  Сервер новее страницы — доступно обновление.
                </p>
                {onReload && (
                  <button
                    onClick={onReload}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-emerald-50 text-xs font-semibold border border-emerald-500/60 transition-all"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Обновить страницу</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-amber-300/70">Актуальная версия.</p>
            )}

            {updateCommand && (
              <div className="space-y-1 pt-1">
                <div className="text-[10.5px] text-amber-300/70">Обновление сервера:</div>
                <div className="flex items-stretch gap-1.5">
                  <code className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-black/40 border border-amber-800/70 text-[10.5px] font-mono break-all">
                    {updateCommand}
                  </code>
                  <button
                    onClick={copyCommand}
                    className="px-2 rounded-lg bg-amber-800 hover:bg-amber-700 border border-amber-700/60 text-amber-100 shrink-0"
                    title="Скопировать команду"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Author */}
          <div className="bg-amber-900/40 p-3 rounded-xl border border-amber-800/60 space-y-1">
            <div className="font-bold text-amber-100 text-xs flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-amber-400" />
              <span>Автор</span>
            </div>
            <p>
              Создано <strong className="text-amber-100">{AUTHOR}</strong>. Исходный код открыт и
              распространяется свободно.
            </p>
          </div>

          {/* License */}
          <div className="bg-amber-900/40 p-3 rounded-xl border border-amber-800/60 space-y-1.5">
            <div className="font-bold text-amber-100 text-xs flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-400" />
              <span>Лицензия</span>
            </div>
            <p>
              GNU General Public License v3.0 (GPL-3.0) — свободное ПО с сохранением свободы
              (copyleft). Вы можете использовать, изучать, изменять и распространять программу
              при условии, что производные работы остаются под той же лицензией.
            </p>
            <p className="text-[11px] text-amber-300/80">
              Полный текст лицензии — в файле <span className="font-mono">LICENSE</span> репозитория.
            </p>
          </div>

          {/* Stack */}
          <div className="bg-amber-900/40 p-3 rounded-xl border border-amber-800/60 space-y-1">
            <div className="font-bold text-amber-100 text-xs flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>Технологии</span>
            </div>
            <p className="text-[11px]">
              React · TypeScript · Vite · Tailwind CSS · Express · Socket.io · GADDAG-словарь
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-col sm:flex-row gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-100 text-xs font-medium border border-emerald-700/50 transition-all"
            >
              <Github className="w-4 h-4 text-emerald-300" />
              <span>Исходный код</span>
            </a>
            <a
              href={LICENSE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-100 text-xs font-medium border border-emerald-700/50 transition-all"
            >
              <Scale className="w-4 h-4 text-emerald-300" />
              <span>Текст лицензии</span>
            </a>
          </div>

          {/* Copyright notice */}
          <p className="text-center text-[10.5px] text-amber-300/70 leading-relaxed">
            © {new Date().getFullYear()} {AUTHOR}. Free software under the GNU GPL v3.
          </p>
        </div>

        {/* Footer */}
        <div className="p-3 bg-amber-900/80 border-t border-amber-800 text-right">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-700 text-amber-100 text-xs font-medium"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
