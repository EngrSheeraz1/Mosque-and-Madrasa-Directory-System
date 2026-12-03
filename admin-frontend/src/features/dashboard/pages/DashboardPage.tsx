import { ErrorState } from '../../../shared/components/ErrorState'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { getApiErrorMessage } from '../../../shared/lib/apiError'
import { StatsCard } from '../components/StatsCard'
import { useStats } from '../hooks/useStats'

export function DashboardPage() {
  const { data, isPending, isError, error, refetch } = useStats()

  return (
    <section aria-labelledby="dashboard-heading" className="flex flex-col gap-6">
      <h1
        id="dashboard-heading"
        className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
      >
        Dashboard
      </h1>

      {isPending ? (
        <LoadingSpinner label="Loading statistics…" />
      ) : isError ? (
        <ErrorState
          title="Could not load statistics"
          message={getApiErrorMessage(error, 'Please try again.')}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatsCard label="Total Mosques" value={data.totalMosques} />
          <StatsCard label="Total Cities" value={data.totalCities} />
          <StatsCard label="Total Madaris" value={data.totalMadaris} />
        </div>
      )}
    </section>
  )
}
