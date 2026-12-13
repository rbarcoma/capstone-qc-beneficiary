import { Info } from 'lucide-react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { formatMonth } from '@/components/analytics-workspace';
import { formatEnergy } from '@/components/energy-workspace';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from '@/components/ui/chart';
import type { ForecastEvidence } from '@/types';

const series = [
    {
        key: 'actual_kwh',
        label: 'Verified actual',
        color: 'var(--primary)',
        pattern: undefined,
        borderStyle: 'solid',
    },
    {
        key: 'linear_kwh',
        label: 'Linear Regression',
        color: 'var(--chart-2)',
        pattern: '6 4',
        borderStyle: 'dashed',
    },
    {
        key: 'baseline_kwh',
        label: 'Previous-three-month mean',
        color: 'var(--evaluation-baseline)',
        pattern: '2 4',
        borderStyle: 'dotted',
    },
] as const;
const chartConfig = Object.fromEntries(
    series.map(({ key, label, color }) => [key, { label, color }]),
) satisfies ChartConfig;

export function ModelEvaluationChart({
    evidence,
}: {
    evidence: ForecastEvidence[];
}) {
    if (!evidence.length)
        return (
            <p className="text-sm text-muted-foreground">
                No valid stored historical predictions are available to chart.
            </p>
        );
    return (
        <figure
            className="min-w-0 space-y-4 [--evaluation-baseline:var(--chart-4)] dark:[--evaluation-baseline:var(--chart-3)]"
            aria-label="Actual and predicted consumption for stored walk-forward evaluation months"
        >
            <ul
                aria-label="Evaluation chart legend"
                className="flex flex-wrap gap-x-5 gap-y-2 text-xs"
            >
                {series.map(({ key, label, color, borderStyle }) => (
                    <li key={key} className="flex min-w-0 items-center gap-2">
                        <span
                            aria-hidden="true"
                            className="w-6 shrink-0 border-t-2"
                            style={{
                                borderColor: color,
                                borderTopStyle: borderStyle,
                            }}
                        />
                        <span className="[overflow-wrap:anywhere]">
                            {label}
                        </span>
                    </li>
                ))}
            </ul>
            <ChartContainer
                config={chartConfig}
                className="aspect-auto h-[260px] w-full sm:h-[300px]"
                role="region"
                aria-label="Actual versus predicted electricity consumption in kWh"
            >
                <LineChart
                    accessibilityLayer
                    aria-label="Stored evaluation values by month. Use arrow keys to review values."
                    data={evidence}
                    margin={{ top: 24, right: 12, bottom: 4, left: 0 }}
                >
                    <CartesianGrid
                        vertical={false}
                        stroke="var(--border)"
                        strokeOpacity={0.55}
                    />
                    <XAxis
                        dataKey="month"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: 'var(--muted-foreground)' }}
                        tickMargin={10}
                        minTickGap={24}
                        interval="preserveStartEnd"
                        padding={{ left: 8, right: 8 }}
                        tickFormatter={(value) =>
                            new Intl.DateTimeFormat('en-PH', {
                                month: 'short',
                                year: '2-digit',
                                timeZone: 'UTC',
                            }).format(
                                new Date(
                                    `${String(value).slice(0, 7)}-01T00:00:00Z`,
                                ),
                            )
                        }
                    />
                    <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: 'var(--muted-foreground)' }}
                        tickMargin={8}
                        width={52}
                        domain={[
                            (minimum: number) => Math.min(0, minimum),
                            'auto',
                        ]}
                        tickFormatter={(value) =>
                            new Intl.NumberFormat('en-PH', {
                                notation: 'compact',
                                maximumFractionDigits: 1,
                            }).format(Number(value))
                        }
                        label={{
                            value: 'kWh',
                            position: 'top',
                            offset: 8,
                            fill: 'var(--muted-foreground)',
                            fontSize: 10,
                        }}
                    />
                    <ChartTooltip
                        cursor={{
                            stroke: 'var(--border)',
                            strokeDasharray: '3 3',
                        }}
                        content={(props) => (
                            <ChartTooltipContent
                                active={props.active}
                                label={props.label}
                                payload={props.payload}
                                className="max-w-[min(280px,calc(100vw-6rem))]"
                                labelFormatter={(_label, payload) =>
                                    formatMonth(
                                        String(payload[0]?.payload.month),
                                    )
                                }
                                formatter={(value, name, item) => {
                                    const model = series.find(
                                        ({ key }) => key === item.dataKey,
                                    );
                                    return (
                                        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                                                <span
                                                    aria-hidden="true"
                                                    className="w-4 shrink-0 border-t-2"
                                                    style={{
                                                        borderColor:
                                                            model?.color,
                                                        borderTopStyle:
                                                            model?.borderStyle,
                                                    }}
                                                />
                                                <span className="[overflow-wrap:anywhere]">
                                                    {model?.label ?? name}
                                                </span>
                                            </span>
                                            <span className="font-mono font-medium tabular-nums">
                                                {formatEnergy(Number(value))}{' '}
                                                kWh
                                            </span>
                                        </div>
                                    );
                                }}
                            />
                        )}
                    />
                    {series.map(({ key, pattern }) => (
                        <Line
                            key={key}
                            type="linear"
                            dataKey={key}
                            stroke={`var(--color-${key})`}
                            strokeWidth={key === 'actual_kwh' ? 2.5 : 2}
                            strokeDasharray={pattern}
                            strokeLinecap="round"
                            dot={{
                                r: 3,
                                fill: `var(--color-${key})`,
                                stroke: 'var(--card)',
                                strokeWidth: 1.5,
                            }}
                            activeDot={{
                                r: 5,
                                stroke: 'var(--card)',
                                strokeWidth: 2,
                            }}
                            connectNulls={false}
                            isAnimationActive={false}
                        />
                    ))}
                </LineChart>
            </ChartContainer>
            <figcaption className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-xs leading-5 text-muted-foreground">
                <Info
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span>
                    Each point represents a held-out month from the selected
                    run’s stored evaluation. These historical predictions are
                    separate from the issued next-month forecast.
                </span>
            </figcaption>
            <table className="sr-only">
                <caption>
                    Stored actual and predicted consumption in kWh
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Month</th>
                        {series.map(({ key, label }) => (
                            <th key={key} scope="col">
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {evidence.map((row) => (
                        <tr key={row.month}>
                            <th scope="row">{formatMonth(row.month)}</th>
                            {series.map(({ key }) => (
                                <td key={key}>{formatEnergy(row[key])} kWh</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}
