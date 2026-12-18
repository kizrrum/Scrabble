import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { ServerVersionInfo } from '../utils/versionUtils';

interface UpdateBannerProps {
  isOpen: boolean;
  /** Версия, зашитая в текущий бандл. */
  clientVersion: string;
  serverInfo: ServerVersionInfo | null;
  onReload: () => void;
  onOpenAbout: () => void;
  onDismiss: () => void;
}

/**
 * Ненавязчивая плашка «доступно обновление». Появляется, когда сервер отдаёт
 * более новую сборку, чем открыта в браузере: у игроков, держащих вкладку
 * открытой во время обновления сервера. Закрывается крестиком; повторно
 * не всплывает, пока не появится следующая новая версия.
 */
export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  isOpen,
  clientVersion,
  serverInfo,
  onReload,
  onOpenAbout,
  onDismiss,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 max-w-[calc(100vw-2rem)] sm:max-w-sm">
      <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-900/95 border border-emerald-600 text-emerald-50 shadow-xl backdrop-blur-md">
        <RefreshCw className="w-5 h-5 shrink-0 text-amber-300" />
        <div className="flex-1 min-w-0 text-[11px] leading-snug">
          <div className="font-semibold">Доступно обновление</div>
          <button
            onClick={onOpenAbout}
            className="text-emerald-300/80 hover:text-emerald-200 underline decoration-dotted text-left"
            title="Подробности в разделе «О программе»"
          >
            клиент {clientVersion}
            {serverInfo ? ` → сервер ${serverInfo.version}` : ''}
          </button>
        </div>
        <button
          onClick={onReload}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0"
        >
          Обновить
        </button>
        <button
          onClick={onDismiss}
          className="p-1 rounded-lg text-emerald-300 hover:text-emerald-50 hover:bg-emerald-800/60 shrink-0"
          title="Скрыть"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
