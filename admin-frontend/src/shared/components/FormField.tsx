import type { ReactNode } from 'react'

interface FormFieldProps {
  /** Must match the `id` of the control rendered as children. */
  htmlFor: string
  label: string
  error?: string
  children: ReactNode
}

/**
 * Presentational field wrapper: label + control slot + inline error.
 * Reusable across every admin form; holds no form logic of its own.
 */
export function FormField({ htmlFor, label, error, children }: FormFieldProps) {
  const errorId = `${htmlFor}-error`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
