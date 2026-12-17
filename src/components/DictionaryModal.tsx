import React, { useState } from 'react';
import { defaultDictionary } from '../dictionary/gaddag';
import { Search, Sparkles, X, CheckCircle2, AlertCircle } from 'lucide-react';

interface DictionaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DictionaryModal: React.FC<DictionaryModalProps> = ({ isOpen, onClose }) => {
  const [searchWord, setSearchWord] = useState('');
  const [checkResult, setCheckResult] = useState<{ searched: string; exists: boolean } | null>(null);

  const [rackInput, setRackInput] = useState('');
  const [anagramResults, setAnagramResults] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleCheckWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchWord.trim()) return;
    const w = searchWord.trim().toLowerCase();
    const exists = defaultDictionary.hasWord(w);
    setCheckResult({ searched: w.toUpperCase(), exists });
  };

  const handleSolveAnagrams = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rackInput.trim()) return;
    const words = defaultDictionary.findWordsWithRack(rackInput.trim());
    setAnagramResults(words);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden text-amber-100">
        {/* Header */}
        <div className="p-4 bg-amber-900/80 border-b border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Search className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-amber-50 leading-none">
              Проверка слов и Анаграммы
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
        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          {/* Section 1: Check Word */}
          <div className="bg-amber-900/30 p-4 rounded-xl border border-amber-800/50 space-y-3">
            <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-amber-400" />
              <span>Проверить слово в словаре</span>
            </h3>

            <form onSubmit={handleCheckWord} className="flex gap-2">
              <input
                type="text"
                value={searchWord}
                onChange={e => setSearchWord(e.target.value)}
                placeholder="Введите слово (напр. ЭРУДИТ)"
                className="flex-1 px-3 py-2 rounded-xl bg-amber-950 border border-amber-700/80 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 font-bold text-xs text-amber-100 transition-colors"
              >
                Проверить
              </button>
            </form>

            {checkResult && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
                  checkResult.exists
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                    : 'bg-red-950/60 border-red-600/60 text-red-300'
                }`}
              >
                {checkResult.exists ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>Слово "{checkResult.searched}" есть в словаре Эрудит!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                    <span>Слово "{checkResult.searched}" не найдено в словаре.</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Anagram Solver */}
          <div className="bg-amber-900/30 p-4 rounded-xl border border-amber-800/50 space-y-3">
            <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Поиск слов из набора букв (Анаграммы)</span>
            </h3>

            <form onSubmit={handleSolveAnagrams} className="flex gap-2">
              <input
                type="text"
                value={rackInput}
                onChange={e => setRackInput(e.target.value)}
                placeholder="Введите свои буквы (напр. Д О М К О Т А)"
                className="flex-1 px-3 py-2 rounded-xl bg-amber-950 border border-amber-700/80 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 font-bold text-xs text-amber-100 transition-colors"
              >
                Найти слова
              </button>
            </form>

            {anagramResults.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs text-amber-300/80 font-medium">
                  Найдено слов: {anagramResults.length}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2 bg-amber-950/60 rounded-xl border border-amber-800/50">
                  {anagramResults.map((word, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-amber-800/60 border border-amber-700 text-amber-100 font-mono text-xs font-bold"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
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
