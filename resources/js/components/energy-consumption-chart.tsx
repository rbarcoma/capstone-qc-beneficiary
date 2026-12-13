import { CalendarDays, Info } from 'lucide-react';
import { useId, useState } from 'react';
import {
    Area,
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceDot,
    XAxis,
    YAxis,
} from 'recharts';
import { formatMonth } from '@/components/analytics-workspace';
import { formatEnergy } from '@/components/energy-workspace';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from '@/components/ui/chart';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { AnalyticsRow } from '@/types';

export type IssuedEnergyForecast = { month: string; kwh: number };
const chartConfig = {
    actual: { label: 'Verified consumption', color: 'var(--primary)' },
    predicted: {
        label: 'Issued Linear Regression forecast',
        color: 'var(--energy-forecast)',
    },
} satisfies ChartConfig;

function monthDate(month: string) {
    return new Date(`${month.slice(0, 7)}-01T00:00:00Z`);
}
function offsetMonth(month: string, offset: number) {
    const date = monthDate(month);
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 10);
}

export function EnergyConsumptionChart({
    rows,
    forecast,
}: {
    rows: AnalyticsRow[];
    forecast: IssuedEnergyForecast | null;
}) {
    const [windowMonths, setWindowMonths] = useState(12);
    const id = useId().replace(/:/g, '');
    const gradientId = `energy-consumption-fill-${id}`;
    const latest = rows.at(-1);
    const nextForecast =
        latest && forecast?.month === offsetMonth(latest.month, 1)
            ? forecast
            : null;
    const months = latest
        ? Array.from(
              { length: windowMonths + (nextForecast ? 1 : 0) },
              (_, index) => offsetMonth(latest.month, index - windowMonths + 1),
          )
        : [];
    const byMonth = new Map(rows.map((row) => [row.month, row.kwh]));
    const points = months.map((month) => ({
        month,
        actual: byMonth.get(month) ?? null,
        predicted:
            nextForecast?.month === month
                ? nextForecast.kwh
                : nextForecast && latest?.month === month
                  ? latest.kwh
                  : null,
    }));
    const isolated = points.filter(
        (point, index) =>
            point.actual !== null &&
            points[index - 1]?.actual == null &&
            points[index + 1]?.actual == null,
    );
    const hasGaps = points
        .slice(0, windowMonths)
        .some((point) => point.actual === null);
    return (
        <figure
            className="min-w-0 space-y-5 [--energy-forecast:#0f766e] dark:[--energy-forecast:var(--chart-2)]"
            aria-label="Verified electricity consumption and issued next-month forecast in kWh"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="w-full min-w-0 sm:w-auto">
                    <Label htmlFor={`energy-window-${id}`} className="sr-only">
                        Consumption chart time window
                    </Label>
                    <Select
                        value={String(windowMonths)}
                        onValueChange={(value) =>
                            setWindowMonths(Number(value))
                        }
                        disabled={!latest}
                    >
                        <SelectTrigger
                            id={`energy-window-${id}`}
                            className="h-10 w-full bg-card sm:w-[220px]"
                        >
                            <span className="flex min-w-0 items-center gap-2">
                                <CalendarDays
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-primary"
                                />
                                <SelectValue />
                            </span>
                        </SelectTrigger>
                        <SelectContent>
                            {[6, 12, 24].map((value) => (
                                <SelectItem key={value} value={String(value)}>
                                    Last {value} Months
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <ul
                    aria-label="Consumption chart legend"
                    className="flex min-w-0 flex-wrap gap-x-5 gap-y-2 text-xs"
                >
                    <li className="flex min-w-0 items-center gap-2">
                        <span
                            aria-hidden="true"
                            className="h-0.5 w-6 shrink-0 bg-primary"
                        />
                        <span>Verified consumption</span>
                    </li>
                    <li className="flex min-w-0 items-center gap-2">
                        <span
                            aria-hidden="true"
                            className="w-6 shrink-0 border-t-2 border-dashed"
                            style={{ borderColor: 'var(--energy-forecast)' }}
                        />
                        <span>Issued Linear Regression forecast</span>
                    </li>
                </ul>
            </div>
            {!latest ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                    No current verified consumption is available to chart.
                </p>
            ) : (
                <>
                    <ChartContainer
                        config={chartConfig}
                        className="aspect-auto h-[270px] w-full sm:h-[330px]"
                        role="region"
                        aria-label="Verified electricity consumption and issued next-month forecast in kWh"
                    >
                        <ComposedChart
                            accessibilityLayer
                            aria-label="Electricity consumption by month. Use arrow keys to review recorded values."
                            data={points}
                            margin={{ top: 24, right: 16, bottom: 4, left: 0 }}
                        >
                            <defs>
                                <linearGradient
                                    id={gradientId}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor="var(--color-actual)"
                                        stopOpacity={0.3}
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor="var(--color-actual)"
                                        stopOpacity={0.025}
                                    />
                                </linearGradient>
                            </defs>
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
                                minTickGap={28}
                                interval="preserveStartEnd"
                                padding={{ left: 8, right: 8 }}
                                tickFormatter={(value) =>
                                    new Intl.DateTimeFormat('en-PH', {
                                        month: 'short',
                                        year: '2-digit',
                                        timeZone: 'UTC',
                                    }).format(monthDate(String(value)))
                                }
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                tick={{ fill: 'var(--muted-foreground)' }}
                                width={52}
                                tickMargin={8}
                                domain={[0, 'auto']}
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
                                content={(props) => (
                                    <ChartTooltipContent
                                        active={props.active}
                                        label={props.label}
                                        className="max-w-[min(320px,calc(100vw-2rem))]"
                                        payload={props.payload?.filter(
                                            (item) =>
                                                item.dataKey !== 'predicted' ||
                                                item.payload.month ===
                                                    nextForecast?.month,
                                        )}
                                        labelFormatter={(_label, payload) =>
                                            formatMonth(
                                                String(
                                                    payload[0]?.payload.month,
                                                ),
                                            )
                                        }
                                        formatter={(value, name) => (
                                            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                                                <span className="text-muted-foreground">
                                                    {chartConfig[
                                                        name as keyof typeof chartConfig
                                                    ]?.label ?? name}
                                                </span>
                                                <span className="font-mono font-medium tabular-nums">
                                                    {formatEnergy(
                                                        Number(value),
                                                    )}{' '}
                                                    kWh
                                                </span>
                                            </div>
                                        )}
                                    />
                                )}
                            />
                            <Area
                                type="monotone"
                                dataKey="actual"
                                baseValue={0}
                                stroke="var(--color-actual)"
                                strokeWidth={2.5}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill={`url(#${gradientId})`}
                                dot={false}
                                connectNulls={false}
                                isAnimationActive={false}
                            />
                            <Line
                                type="monotone"
                                dataKey="predicted"
                                stroke="var(--color-predicted)"
                                strokeWidth={2.5}
                                strokeDasharray="6 4"
                                strokeLinecap="round"
                                dot={false}
                                connectNulls={false}
                                isAnimationActive={false}
                            />
                            {isolated.map((point) => (
                                <ReferenceDot
                                    key={point.month}
                                    x={point.month}
                                    y={point.actual!}
                                    r={3}
                                    fill="var(--color-actual)"
                                    stroke="var(--background)"
                                />
                            ))}
                            {nextForecast && (
                                <ReferenceDot
                                    x={nextForecast.month}
                                    y={nextForecast.kwh}
                                    r={4}
                                    fill="var(--color-predicted)"
                                    stroke="var(--background)"
                                    strokeWidth={2}
                                />
                            )}
                        </ComposedChart>
                    </ChartContainer>
                    <table className="sr-only">
                        <caption>Consumption chart data in kWh</caption>
                        <thead>
                            <tr>
                                <th scope="col">Month</th>
                                <th scope="col">Verified consumption</th>
                                <th scope="col">Issued next-month forecast</th>
                            </tr>
                        </thead>
                        <tbody>
                            {points.map((point) => (
                                <tr key={point.month}>
                                    <th scope="row">
                                        {formatMonth(point.month)}
                                    </th>
                                    <td>
                                        {point.actual === null
                                            ? 'No verified record'
                                            : `${formatEnergy(point.actual)} kWh`}
                                    </td>
                                    <td>
                                        {point.month === nextForecast?.month
                                            ? `${formatEnergy(nextForecast.kwh)} kWh`
                                            : 'Not the next-month period'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
            <figcaption className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-xs leading-5 text-muted-foreground">
                <Info
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span>
                    Solid line and shaded area show verified electricity
                    consumption.{' '}
                    {nextForecast
                        ? 'The dashed segment shows the issued next-month Linear Regression forecast.'
                        : 'A current valid issued next-month forecast is unavailable for this building.'}
                    {hasGaps && ' Missing verified months remain gaps.'}
                </span>
            </figcaption>
        </figure>
    );
}
