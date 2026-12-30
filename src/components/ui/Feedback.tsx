import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { cn } from '../../utils/cn'

export function ToastContainer() {
  const { toasts, dismissToast } = useApp()

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 pointer-events-none max-w-sm w-full px-4 sm:px-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const icon =
            t.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            ) : t.variant === 'info' ? (
              <Info className="w-4 h-4 text-sky-500 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            )

          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
              className={cn(
                'pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl bg-surface-elevated border border-border-strong shadow-lg text-sm font-medium text-text-primary',
              )}
            >
              {icon}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                onClick={() => dismissToast(t.id)}
                className="text-text-muted hover:text-text-primary p-0.5 rounded"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

export function ConfirmDialog() {
  const { confirmState, resolveConfirm } = useApp()

  return (
    <AnimatePresence>
      {confirmState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => resolveConfirm(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            className="relative z-10 w-full max-w-md rounded-2xl bg-surface border border-border-strong shadow-2xl p-6"
          >
            <h3 className="text-lg font-bold text-text-primary">{confirmState.title}</h3>
            <p className="text-sm text-text-secondary mt-2 leading-relaxed">
              {confirmState.description}
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button onClick={() => resolveConfirm(false)} className="btn-secondary">
                {confirmState.cancelLabel ?? 'Cancel'}
              </button>
              <button
                onClick={() => resolveConfirm(true)}
                className={cn(
                  'inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all active:scale-97',
                  confirmState.destructive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-accent hover:bg-accent-hover',
                )}
              >
                {confirmState.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
