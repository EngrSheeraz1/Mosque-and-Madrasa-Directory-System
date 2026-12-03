import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  message?: string
  action?: ReactNode
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
        {title}
      </h2>
      {message ? (
        <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">
          {message}
        </p>
      ) : null}
      {action}
    </div>
  )
}
