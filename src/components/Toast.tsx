import React from 'react';
import { Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-2">
      {toasts.map(toast => {
        let bgClass = 'bg-amber-900 border-amber-700 text-amber-100';
        let Icon = Info;

        if (toast.type === 'success') {
          bgClass = 'bg-emerald-900 border-emerald-700 text-emerald-100';
          Icon = CheckCircle;
        } else if (toast.type === 'error') {
          bgClass = 'bg-red-900 border-red-700 text-red-100';
          Icon = XCircle;
        } else if (toast.type === 'warning') {
          bgClass = 'bg-amber-800 border-amber-600 text-amber-100';
          Icon = AlertTriangle;
        }

        return (
          <div
            key={toast.id}
            onClick={() => onDismiss(toast.id)}
            className={`p-3 rounded-xl border shadow-xl flex items-center gap-2.5 text-xs font-semibold pointer-events-auto cursor-pointer animate-slide-up backdrop-blur-md ${bgClass}`}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span className="flex-1">{toast.text}</span>
          </div>
        );
      })}
    </div>
  );
};
