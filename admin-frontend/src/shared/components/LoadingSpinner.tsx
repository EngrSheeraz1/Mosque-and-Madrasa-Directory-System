interface LoadingSpinnerProps {
  label?: string
  /** Fill the viewport (used by the auth gate / full-page loading states). */
  fullScreen?: boolean
}

export function LoadingSpinner({
  label = 'Loading…',
  fullScreen = false,
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        fullScreen
          ? 'flex min-h-screen flex-col items-center justify-center gap-3'
          : 'flex flex-col items-center justify-center gap-3 p-6'
      }
    >
      <span
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-600"
      />
      <span className="text-sm text-slate-500">{label}</span>
    </div>
  )
}
