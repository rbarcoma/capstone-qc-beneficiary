import { useState } from 'react';
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceDot,
    XAxis,
    YAxis,
} from 'recharts';
import { formatMonth } from '@/components/analytics-workspace';
import { formatEnergy } from '@/components/energy-workspace';
import { Button } from '@/components/ui/button';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from '@/components/ui/chart';
import type { AnalyticsRow } from '@/types';

export type IssuedEnergyForecast = { month: string; kwh: number };
const navy = '#173a7a';
const teal = '#0f766e';
const chartConfig = {
    actual: { label: 'Verified consumption', color: navy },
    predicted: { label: 'Issued Linear Regression forecast', color: teal },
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
    return (
        <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Consumption chart time window"
                >
                    {[6, 12, 24].map((value) => (
                        <Button
                            key={value}
                            type="button"
                            variant={
                                windowMonths === value ? 'default' : 'outline'
                            }
                            size="sm"
                            aria-pressed={windowMonths === value}
                            onClick={() => setWindowMonths(value)}
                        >
                            Last {value} Months
                        </Button>
                    ))}
                </div>
                <div className="flex flex-wrap gap-4 text-xs">
                    <span className="flex items-center gap-2">
                        <span
                            className="h-0.5 w-6"
                            style={{ background: navy }}
                        />
                        Verified consumption
                    </span>
                    <span className="flex items-center gap-2">
                        <span
                            className="w-6 border-t-2 border-dashed"
                            style={{ borderColor: teal }}
                        />
                        Issued Linear Regression forecast
                    </span>
                </div>
            </div>
            {!latest ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                    No current verified consumption is available to chart.
                </p>
            ) : (
                <ChartContainer
                    config={chartConfig}
                    className="aspect-auto h-[250px] w-full"
                    role="region"
                    aria-label="Verified electricity consumption and issued next-month forecast in kWh"
                >
                    <LineChart
                        accessibilityLayer
                        data={points}
                        margin={{ top: 24, right: 16, bottom: 4, left: 0 }}
                    >
                        <CartesianGrid
                            vertical={false}
                            stroke="var(--border)"
                            strokeOpacity={0.5}
                        />
                        <XAxis
                            dataKey="month"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            minTickGap={40}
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
                                            String(payload[0]?.payload.month),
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
                                                {formatEnergy(Number(value))}{' '}
                                                kWh
                                            </span>
                                        </div>
                                    )}
                                />
                            )}
                        />
                        <Line
                            type="monotone"
                            dataKey="actual"
                            stroke="var(--color-actual)"
                            strokeWidth={2}
                            dot={false}
                            connectNulls={false}
                            isAnimationActive={false}
                        />
                        <Line
                            type="monotone"
                            dataKey="predicted"
                            stroke="var(--color-predicted)"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            dot={false}
                            connectNulls={false}
                            isAnimationActive={false}
                        />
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
                    </LineChart>
                </ChartContainer>
            )}
            {!nextForecast && (
                <p className="text-xs text-muted-foreground">
                    A current valid issued next-month forecast is unavailable
                    for this building.
                </p>
            )}
        </div>
    );
}
