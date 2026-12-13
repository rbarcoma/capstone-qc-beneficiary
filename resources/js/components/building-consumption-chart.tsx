import { Info } from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    LabelList,
    Rectangle,
    XAxis,
    YAxis,
    type LabelProps,
} from 'recharts';
import { formatMonth } from '@/components/analytics-workspace';
import { formatEnergy } from '@/components/energy-workspace';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from '@/components/ui/chart';

function ConsumptionLabel({ viewBox, value }: LabelProps) {
    if (
        !viewBox ||
        !('width' in viewBox) ||
        value === null ||
        value === undefined
    )
        return <g />;
    const width = Number(viewBox.width),
        x = Number(viewBox.x) + width / 2,
        y = Number(viewBox.y);
    const narrow = width < 96;
    const full = formatEnergy(Number(value));
    const displayed =
        narrow && full.length * 5.5 > width
            ? new Intl.NumberFormat('en-PH', {
                  notation: 'compact',
                  maximumFractionDigits: 1,
              }).format(Number(value))
            : full;
    return (
        <text
            x={x}
            y={Math.max(14, y - (narrow ? 24 : 10))}
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize={narrow ? 10 : 12}
            fontWeight={600}
        >
            {displayed}
            {narrow ? (
                <tspan x={x} dy={12}>
                    kWh
                </tspan>
            ) : (
                ' kWh'
            )}
        </text>
    );
}

export function BuildingConsumptionChart({
    buildings,
    period,
}: {
    buildings: { id: number; name: string; kwh: number }[];
    period: string;
}) {
    const total = buildings.reduce((sum, building) => sum + building.kwh, 0);
    const series = [...buildings]
        .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id)
        .map((building, index) => ({
            key: `building_${building.id}`,
            label: building.name,
            kwh: building.kwh,
            color: `var(--chart-${(index % 5) + 1})`,
            share:
                total > 0
                    ? `${((building.kwh / total) * 100).toFixed(1)}%`
                    : null,
        }));
    const config = Object.fromEntries(
        series.map(({ key, label, color }) => [key, { label, color }]),
    ) satisfies ChartConfig;
    const point = {
        month: period,
        ...Object.fromEntries(series.map(({ key, kwh }) => [key, kwh])),
    };
    return (
        <figure
            className="min-w-0 space-y-4"
            aria-label={`Verified building electricity consumption in kWh for ${formatMonth(period)}`}
        >
            <ChartContainer
                config={config}
                className="aspect-auto h-[280px] w-full sm:h-[310px]"
                role="region"
                aria-label="Building consumption bar chart in kWh"
            >
                <BarChart
                    accessibilityLayer
                    aria-label="Building consumption for the selected month. Use arrow keys to review values."
                    data={[point]}
                    margin={{ top: 44, right: 12, bottom: 4, left: 0 }}
                    barCategoryGap="30%"
                    barGap={8}
                >
                    <CartesianGrid
                        vertical={false}
                        stroke="var(--border)"
                        strokeOpacity={0.65}
                    />
                    <XAxis
                        dataKey="month"
                        tickLine={false}
                        axisLine={{ stroke: 'var(--border)' }}
                        tick={{ fill: 'var(--muted-foreground)' }}
                        tickMargin={10}
                        tickFormatter={(value) => formatMonth(String(value))}
                    />
                    <YAxis
                        tickLine={false}
                        axisLine={{ stroke: 'var(--border)' }}
                        tick={{ fill: 'var(--muted-foreground)' }}
                        tickMargin={8}
                        width={52}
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
                            offset: 12,
                            fill: 'var(--muted-foreground)',
                            fontSize: 10,
                        }}
                    />
                    <ChartTooltip
                        shared={false}
                        cursor={false}
                        content={(props) => (
                            <ChartTooltipContent
                                active={props.active}
                                label={props.label}
                                payload={props.payload}
                                className="max-w-[calc(100vw-2rem)] min-w-[205px] bg-foreground text-background"
                                labelFormatter={(_label, payload) =>
                                    series.find(
                                        ({ key }) =>
                                            key === payload[0]?.dataKey,
                                    )?.label
                                }
                                formatter={(value, _name, item) => {
                                    const building = series.find(
                                        ({ key }) => key === item.dataKey,
                                    );
                                    return (
                                        <div className="grid w-full gap-2">
                                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                                                <span className="flex items-center gap-2 text-background/80">
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-2.5 rounded-[3px]"
                                                        style={{
                                                            background:
                                                                building?.color,
                                                        }}
                                                    />
                                                    Consumption
                                                </span>
                                                <span className="font-medium tabular-nums">
                                                    {formatEnergy(
                                                        Number(value),
                                                    )}{' '}
                                                    kWh
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                                                <span className="text-background/80">
                                                    Share of total
                                                </span>
                                                <span className="font-medium tabular-nums">
                                                    {building?.share ??
                                                        'Unavailable'}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                }}
                            />
                        )}
                    />
                    {series.map(({ key }) => (
                        <Bar
                            key={key}
                            dataKey={key}
                            fill={`var(--color-${key})`}
                            maxBarSize={160}
                            radius={[8, 8, 0, 0]}
                            // Preserve zero-value label entries without drawing a positive bar.
                            shape={<Rectangle />}
                            isAnimationActive={false}
                        >
                            <LabelList
                                dataKey={key}
                                content={ConsumptionLabel}
                            />
                        </Bar>
                    ))}
                </BarChart>
            </ChartContainer>
            <ul
                aria-label="Building consumption legend"
                className="flex flex-wrap gap-x-6 gap-y-2 text-xs"
            >
                {series.map(({ key, label, color, share }) => (
                    <li key={key} className="flex min-w-0 items-center gap-2">
                        <span
                            aria-hidden="true"
                            className="size-3 shrink-0 rounded-[3px]"
                            style={{ background: color }}
                        />
                        <span className="[overflow-wrap:anywhere]">
                            {label}{' '}
                            <span className="font-medium">
                                ({share ?? 'share unavailable'})
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            <figcaption className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-xs leading-5 text-muted-foreground">
                <Info
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span>
                    Each bar shows the verified electricity consumption of a
                    building for the selected month.
                    {total === 0 &&
                        ' Share of total is unavailable because the combined consumption is zero.'}
                </span>
            </figcaption>
            <table className="sr-only">
                <caption>
                    Building consumption and share for {formatMonth(period)}
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Building</th>
                        <th scope="col">Consumption (kWh)</th>
                        <th scope="col">Share of total</th>
                    </tr>
                </thead>
                <tbody>
                    {series.map(({ key, label, kwh, share }) => (
                        <tr key={key}>
                            <th scope="row">{label}</th>
                            <td>{formatEnergy(kwh)} kWh</td>
                            <td>
                                {share ??
                                    'Unavailable: combined consumption is zero'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}
