import { Link } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import { formatDate } from '../../../shared/lib/formatDate'
import type { AdminMosque } from '../types/mosque'

interface MosqueTableRowProps {
  mosque: AdminMosque
  onDelete: (mosque: AdminMosque) => void
}

const cell = 'px-4 py-3 align-middle text-sm text-slate-700 dark:text-slate-200'
const actionLink =
  'rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'

export function MosqueTableRow({ mosque, onDelete }: MosqueTableRowProps) {
  return (
    <tr className="border-b border-slate-100 last:border-0 dark:border-slate-800">
      <td className={cell}>
        {mosque.image?.url ? (
          <img
            src={mosque.image.url}
            alt={mosque.mosqueName}
            className="h-10 w-10 rounded object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label="No image"
            className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-[10px] font-medium text-slate-400 dark:bg-slate-800"
          >
            N/A
          </div>
        )}
      </td>
      <td className={`${cell} font-medium text-slate-900 dark:text-slate-100`}>
        {mosque.mosqueName}
      </td>
      <td className={cell}>{mosque.city}</td>
      <td className={`${cell} hidden lg:table-cell`}>{mosque.area}</td>
      <td className={`${cell} hidden md:table-cell`}>{mosque.imamName}</td>
      <td className={cell}>
        <span
          className={
            mosque.hasMadrasa
              ? 'inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
              : 'inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400'
          }
        >
          {mosque.hasMadrasa ? 'Yes' : 'No'}
        </span>
        {mosque.hasMadrasa && mosque.madrasaName ? (
          <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
            {mosque.madrasaName}
          </span>
        ) : null}
      </td>
      <td className={`${cell} hidden whitespace-nowrap md:table-cell`}>
        {formatDate(mosque.createdAt)}
      </td>
      <td className={cell}>
        <div className="flex items-center gap-2">
          <Link
            to={ROUTES.mosqueView(mosque._id)}
            aria-label={`View ${mosque.mosqueName}`}
            className={actionLink}
          >
            View
          </Link>
          <Link
            to={ROUTES.mosqueGallery(mosque._id)}
            aria-label={`Manage gallery for ${mosque.mosqueName}`}
            className={actionLink}
          >
            Gallery
          </Link>
          <Link
            to={ROUTES.mosqueEdit(mosque._id)}
            aria-label={`Edit ${mosque.mosqueName}`}
            className={actionLink}
          >
            Edit
          </Link>
          <button
            type="button"
            onClick={() => onDelete(mosque)}
            aria-label={`Delete ${mosque.mosqueName}`}
            className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  )
}
