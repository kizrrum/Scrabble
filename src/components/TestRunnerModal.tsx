import React, { useState, useEffect } from 'react';
import { TestSuiteSummary } from '../types';
import { runAllTests } from '../utils/testRunner';
import { FlaskConical, CheckCircle2, XCircle, Play, ChevronDown, ChevronUp, Clock, ShieldCheck, X } from 'lucide-react';

interface TestRunnerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TestRunnerModal: React.FC<TestRunnerModalProps> = ({ isOpen, onClose }) => {
  const [summary, setSummary] = useState<TestSuiteSummary | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && !summary) {
      handleRunTests();
    }
  }, [isOpen]);

  const handleRunTests = () => {
    setIsRunning(true);
    setTimeout(() => {
      const res = runAllTests();
      setSummary(res);
      setIsRunning(false);
    }, 200);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-amber-100">
        {/* Modal Header */}
        <div className="p-4 bg-amber-900/80 border-b border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
              <FlaskConical className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-50 leading-none">
                Тесты и Диагностика
              </h2>
              <p className="text-xs text-amber-300/80 mt-1">
                Модульное и системное тестирование алгоритмов Эрудит
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-300 hover:text-amber-100 hover:bg-amber-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* Controls & Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-amber-900/40 rounded-xl border border-amber-800/60">
            <button
              onClick={handleRunTests}
              disabled={isRunning}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
            >
              <Play className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Тестирование...' : 'Запустить все тесты'}</span>
            </button>

            {summary && (
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Пройдено: {summary.passed}/{summary.total}</span>
                </div>

                {summary.failed > 0 && (
                  <div className="flex items-center gap-1.5 text-red-400">
                    <XCircle className="w-4 h-4" />
                    <span>Ошибок: {summary.failed}</span>
                  </div>
                )}

                <div className="flex items-center gap-1 text-amber-300/80">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{summary.durationMs} мс</span>
                </div>
              </div>
            )}
          </div>

          {/* Test Results List */}
          {isRunning ? (
            <div className="py-12 flex flex-col items-center justify-center text-amber-300 space-y-3">
              <FlaskConical className="w-10 h-10 text-emerald-400 animate-bounce" />
              <p className="text-sm font-semibold">Выполнение автоматических тестов...</p>
            </div>
          ) : summary ? (
            <div className="space-y-2.5">
              {summary.results.map(test => {
                const isExpanded = expandedId === test.id;
                return (
                  <div
                    key={test.id}
                    className="border border-amber-800/60 rounded-xl bg-amber-900/20 overflow-hidden transition-colors hover:border-amber-700/80"
                  >
                    <div
                      onClick={() => setExpandedId(isExpanded ? null : test.id)}
                      className="p-3 flex items-center justify-between cursor-pointer hover:bg-amber-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {test.passed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                        )}
                        <div>
                          <div className="text-sm font-bold text-amber-100 leading-tight">
                            {test.name}
                          </div>
                          <div className="text-xs text-amber-300/70 mt-0.5">
                            {test.description}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] font-mono text-amber-300/70">
                          {test.durationMs} мс
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            test.passed
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                              : 'bg-red-950 text-red-300 border border-red-500/40'
                          }`}
                        >
                          {test.passed ? 'УСПЕШНО' : 'ОШИБКА'}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-amber-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-amber-400" />
                        )}
                      </div>
                    </div>

                    {/* Detailed Assertion Logs */}
                    {isExpanded && (
                      <div className="p-3 bg-amber-950/80 border-t border-amber-800/60 font-mono text-xs space-y-1.5 text-amber-200/90">
                        {test.details.map((log, idx) => (
                          <div
                            key={idx}
                            className={`py-0.5 px-2 rounded ${
                              log.startsWith('✓')
                                ? 'text-emerald-300 bg-emerald-950/40'
                                : log.startsWith('✗')
                                ? 'text-red-300 bg-red-950/40'
                                : 'text-amber-300/80'
                            }`}
                          >
                            {log}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-amber-900/80 border-t border-amber-800 flex items-center justify-between text-xs text-amber-300/80">
          <div className="flex items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Все тесты соответствуют официальным правилам игры Эрудит</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-700 text-amber-100 font-medium transition-colors"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
