import type { Mosque } from '../types/mosque'
import { MosqueCard } from './MosqueCard'

interface MosqueListProps {
  mosques: Mosque[]
}

/**
 * Presentational responsive grid of mosque cards. Loading / error / empty
 * states are the caller's responsibility (the pages own them).
 */
export function MosqueList({ mosques }: MosqueListProps) {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {mosques.map((mosque) => (
        <li key={mosque._id} className="flex">
          <MosqueCard mosque={mosque} />
        </li>
      ))}
    </ul>
  )
}
