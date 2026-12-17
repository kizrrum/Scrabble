import React from 'react';
import { HelpCircle, X, Award, Star, Zap, Target, Plus } from 'lucide-react';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden text-amber-100">
        {/* Header */}
        <div className="p-4 bg-amber-900/80 border-b border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-amber-50 leading-none">
              Шпаргалка и правила игры Эрудит
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-300 hover:text-amber-100 hover:bg-amber-800/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs leading-relaxed flex-1 text-amber-200/90">
          <div className="bg-amber-900/40 p-3.5 rounded-xl border border-amber-800/60 space-y-1.5">
            <div className="font-bold text-amber-100 text-sm flex items-center gap-1.5">
              <Target className="w-4 h-4 text-amber-400" />
              <span>Цель игры</span>
            </div>
            <p>
              Это игра про слова: составляй настоящие слова из букв в твоей руке и набирай больше всех очков.
              Каждое слово должно быть существующим — игра проверит его по словарю.
              Побеждает тот, кто к концу партии набрал больше очков.
            </p>
          </div>

          <div className="bg-amber-900/40 p-3.5 rounded-xl border border-amber-800/60 space-y-1.5">
            <div className="font-bold text-amber-100 text-sm flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-400" />
              <span>1. Первый ход</span>
            </div>
            <p>
              Первую букву обязательно ставь на звёздочку ★ в центре доски. Игра начинается с неё.
            </p>
          </div>

          <div className="bg-amber-900/40 p-3.5 rounded-xl border border-amber-800/60 space-y-1.5">
            <div className="font-bold text-amber-100 text-sm flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>2. Как класть слова</span>
            </div>
            <p>
              За один ход буквы кладутся строго по прямой: слева направо или сверху вниз
              (не по диагонали, не «уголком»).
              Слово должно пересекаться со старыми буквами на доске — как в кроссворде —
              либо продолжать их. Все получившиеся слова должны быть настоящими, игра это проверит.
            </p>
          </div>

          <div className="bg-amber-900/40 p-3.5 rounded-xl border border-amber-800/60 space-y-2">
            <div className="font-bold text-amber-100 text-sm flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              <span>3. Цветные клетки = бонусы</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-rose-950/90 border border-rose-500 text-rose-200">
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-rose-300 font-extrabold text-xs">3Ш (Красная)</strong>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-700 text-rose-50">x3 Слово</span>
                </div>
                <span className="text-[11px] leading-tight block">Всё твоё слово в 3 раза дороже</span>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-950/90 border border-amber-500 text-amber-200">
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-amber-300 font-extrabold text-xs">2Ш (Оранжевая)</strong>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-600 text-amber-50">x2 Слово</span>
                </div>
                <span className="text-[11px] leading-tight block">Всё твоё слово в 2 раза дороже</span>
              </div>

              <div className="p-2.5 rounded-lg bg-indigo-950/90 border border-indigo-500 text-indigo-200">
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-indigo-300 font-extrabold text-xs">3Б (Фиолетовая)</strong>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-700 text-indigo-50">x3 Буква</span>
                </div>
                <span className="text-[11px] leading-tight block">Только эта буква в 3 раза</span>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-950/90 border border-emerald-500 text-emerald-200">
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-emerald-300 font-extrabold text-xs">2Б (Зеленая)</strong>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-emerald-50">x2 Буква</span>
                </div>
                <span className="text-[11px] leading-tight block">Только эта буква в 2 раза</span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-amber-900/60 border border-amber-400/60 text-amber-100 flex items-center justify-between">
              <div>
                <strong className="text-amber-300 font-extrabold text-xs block">★ Старт в центре</strong>
                <span className="text-[11px] leading-tight">Удваивает очки первого слова (x2)</span>
              </div>
              <span className="px-2 py-1 rounded bg-amber-500 text-amber-950 font-black text-xs">★</span>
            </div>

            <p>
              Совет: дорогую букву ставь на зелёную/фиолетовую клетку, а длинное слово — на красную/оранжевую.
              Бонус работает один раз — только в ход, когда ты впервые положил букву на эту клетку.
            </p>
          </div>

          <div className="bg-amber-900/40 p-3.5 rounded-xl border border-amber-800/60 space-y-1">
            <div className="font-bold text-amber-100 text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-amber-400" />
              <span>4. Бонус +50 (все 7 букв)</span>
            </div>
            <p>
              Если одним ходом используешь сразу все 7 букв из своей руки — получишь ещё 50 очков сверху!
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-amber-900/80 border-t border-amber-800 text-right">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-700 text-amber-100 text-xs font-medium"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
};
