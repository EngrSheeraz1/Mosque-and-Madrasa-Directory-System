import { MosqueTableRow } from './MosqueTableRow'
import type { AdminMosque } from '../types/mosque'

interface MosqueTableProps {
  mosques: AdminMosque[]
  onDelete: (mosque: AdminMosque) => void
}

const th =
  'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'

/**
 * Semantic mosque table. On narrow screens secondary columns are hidden and the
 * remainder scrolls horizontally (overflow-x-auto) so it stays usable.
 */
export function MosqueTable({ mosques, onDelete }: MosqueTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <table className="w-full min-w-[640px] border-collapse">
        <thead className="border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th scope="col" className={th}>
              Image
            </th>
            <th scope="col" className={th}>
              Mosque
            </th>
            <th scope="col" className={th}>
              City
            </th>
            <th scope="col" className={`${th} hidden lg:table-cell`}>
              Area
            </th>
            <th scope="col" className={`${th} hidden md:table-cell`}>
              Imam
            </th>
            <th scope="col" className={th}>
              Madrasa
            </th>
            <th scope="col" className={`${th} hidden md:table-cell`}>
              Created
            </th>
            <th scope="col" className={th}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {mosques.map((mosque) => (
            <MosqueTableRow
              key={mosque._id}
              mosque={mosque}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
