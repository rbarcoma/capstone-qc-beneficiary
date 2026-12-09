import { formatEnergy } from '@/components/energy-workspace';
import type { DecisionReadiness, ForecastComparison } from '@/types';

export default function DecisionSupportInformation({
    comparison,
    readiness,
}: {
    comparison: ForecastComparison | null;
    readiness: DecisionReadiness | null;
}) {
    return (
        <div className="space-y-3 text-xs leading-relaxed">
            {readiness && <CoverageEvidence readiness={readiness} />}
            {comparison?.state === 'available' && (
                <details className="min-w-0 rounded-[9px] bg-secondary p-3">
                    <summary className="cursor-pointer font-semibold text-primary">
                        View comparison evidence
                    </summary>
                    <div className="mt-2 space-y-2 break-words">
                        <p>
                            Current comparison:{' '}
                            {comparison.targetMonth.slice(0, 7)} forecast versus{' '}
                            {comparison.referenceMonth.slice(0, 7)} verified
                            reference. Difference:{' '}
                            {formatEnergy(comparison.differenceKwh)} kWh.
                        </p>
                        <p>
                            Same building; latest complete verified month.
                            Difference = forecast − verified reference.
                            Percentage = difference ÷ positive reference × 100.
                        </p>
                        <p>
                            Run #{comparison.forecastId} · Dataset #
                            {comparison.datasetId}, version{' '}
                            {comparison.datasetVersion} · Model{' '}
                            {comparison.modelVersion}
                        </p>
                        <p className="break-all">
                            Source fingerprint: {comparison.datasetFingerprint}
                        </p>
                        <ul className="list-disc space-y-1 pl-4">
                            {comparison.referenceRecords.map((source) => (
                                <li key={source.recordId}>
                                    Meter #{source.meterId} · Verified record #
                                    {source.recordId}, version {source.version}
                                </li>
                            ))}
                        </ul>
                    </div>
                </details>
            )}
        </div>
    );
}

function CoverageEvidence({ readiness }: { readiness: DecisionReadiness }) {
    const coverage = readiness.coverage;
    return (
        <details className="min-w-0 rounded-[9px] bg-secondary p-3">
            <summary className="cursor-pointer font-semibold text-primary">
                View coverage
            </summary>
            <div className="mt-2 space-y-3">
                <ul className="list-disc space-y-2 pl-4">
                    {readiness.notices.map((notice) => (
                        <li key={notice.code}>{notice.message}</li>
                    ))}
                </ul>
                <p>
                    Complete observations: {readiness.observations} /{' '}
                    {readiness.requiredObservations} required by the existing
                    technical guard. History must be contiguous with required
                    weather; the count alone does not establish eligibility.
                </p>
                <p>As of {new Date(readiness.asOf).toLocaleString()}.</p>
                <p>
                    Required meters: {coverage.requiredMeterCount}. All
                    registered non-removed meters, including inactive meters,
                    follow the existing completeness rule.
                </p>
                {coverage.fromMonth && coverage.throughMonth ? (
                    <>
                        <p>
                            Recorded window: {coverage.fromMonth.slice(0, 7)} to{' '}
                            {coverage.throughMonth.slice(0, 7)}. Verified
                            meter-months: {coverage.verifiedMeterPeriods} /{' '}
                            {coverage.expectedMeterPeriods}. Missing:{' '}
                            {coverage.missingMeterPeriods}; unverified:{' '}
                            {coverage.unverifiedMeterPeriods}.
                        </p>
                        {coverage.incompleteMonths.length > 0 && (
                            <div
                                className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring"
                                role="region"
                                aria-label="Incomplete meter-month coverage"
                                tabIndex={0}
                            >
                                <table className="w-full min-w-[400px] text-left text-xs">
                                    <thead className="text-[11px] text-primary">
                                        <tr>
                                            <th className="p-2">Month</th>
                                            <th className="p-2">
                                                Verified meters
                                            </th>
                                            <th className="p-2">
                                                Missing meter IDs
                                            </th>
                                            <th className="p-2">
                                                Unverified meter IDs
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {coverage.incompleteMonths.map(
                                            (month) => (
                                                <tr
                                                    key={month.month}
                                                    className="border-t"
                                                >
                                                    <td className="p-2">
                                                        {month.month.slice(
                                                            0,
                                                            7,
                                                        )}
                                                    </td>
                                                    <td className="p-2">
                                                        {
                                                            month.verifiedMeterCount
                                                        }{' '}
                                                        /{' '}
                                                        {
                                                            coverage.requiredMeterCount
                                                        }
                                                    </td>
                                                    <td className="p-2">
                                                        {month.missingMeterIds.join(
                                                            ', ',
                                                        ) || 'None'}
                                                    </td>
                                                    <td className="p-2">
                                                        {month.unverifiedMeterIds.join(
                                                            ', ',
                                                        ) || 'None'}
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </>
                ) : (
                    <p>
                        Coverage is not assessable until a recorded billing
                        window exists.
                    </p>
                )}
                {readiness.incompleteWeatherMonths.length > 0 && (
                    <p>
                        Incomplete observed weather months:{' '}
                        {readiness.incompleteWeatherMonths
                            .map((month) => month.slice(0, 7))
                            .join(', ')}
                        .
                    </p>
                )}
                <p>
                    Latest complete verified month:{' '}
                    {readiness.latestCompleteMonth?.slice(0, 7) ??
                        'Unavailable'}
                    .
                </p>
            </div>
        </details>
    );
}
