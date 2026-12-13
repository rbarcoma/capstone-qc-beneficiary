import {
    BarChart3,
    Building2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    FileCheck2,
    Grid2X2,
    LayoutDashboard,
    LockKeyhole,
    Plus,
    Share,
    TrendingUp,
    Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

function BrowserTitleBar() {
    return (
        <div aria-hidden="true" className="landing-preview-chrome">
            <div className="landing-preview-browser-start">
                <span className="landing-preview-dots">
                    <span className="bg-red-500" />
                    <span className="bg-chart-3" />
                    <span className="bg-emerald-500" />
                </span>
                <span className="landing-preview-browser-arrows">
                    <ChevronLeft />
                    <ChevronRight />
                </span>
            </div>
            <span className="landing-preview-url">
                <LockKeyhole />
                QC Energy DSS
            </span>
            <span className="landing-preview-browser-actions">
                <Share />
                <Plus />
            </span>
        </div>
    );
}

function PreviewChart() {
    return (
        <div className="landing-preview-chart rounded-xl border bg-card">
            <p className="font-semibold tracking-tight">Monthly consumption</p>
            <div aria-hidden="true" className="landing-preview-plot">
                <svg
                    viewBox="0 0 520 112"
                    fill="none"
                    className="block w-full"
                    preserveAspectRatio="xMidYMid meet"
                >
                    {[1, 37, 73, 109].map((y) => (
                        <path
                            key={y}
                            d={`M8 ${y}H512`}
                            className="stroke-border/65"
                        />
                    ))}
                    <path
                        d="M8 90C40 92 55 58 84 58S132 92 164 76S216 28 248 36S304 76 332 56S354 34 365 30"
                        pathLength="1"
                        className="landing-preview-history stroke-primary"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                    <circle
                        cx="365"
                        cy="30"
                        r="4"
                        className="landing-preview-history-dot fill-primary"
                    />
                    <g className="landing-preview-forecast-enter">
                        <path
                            d="M365 30C405 0 450 42 510 14"
                            className="landing-preview-forecast"
                            strokeWidth="3"
                            strokeDasharray="6 7"
                            strokeLinecap="round"
                        />
                        <circle
                            cx="510"
                            cy="14"
                            r="4"
                            className="landing-preview-dot"
                        />
                    </g>
                </svg>
            </div>
            <div className="landing-preview-legend">
                <span>
                    <span aria-hidden="true" className="border-primary" />
                    Recorded history
                </span>
                <span>
                    <span
                        aria-hidden="true"
                        className="landing-forecast-key border-dashed"
                    />
                    Next-month estimate
                </span>
            </div>
        </div>
    );
}

export function WorkspacePreview() {
    return (
        <figure
            aria-labelledby="preview-caption"
            className="relative min-w-0"
            data-reveal
        >
            <div
                aria-hidden="true"
                className="landing-preview-glow pointer-events-none absolute inset-x-4 top-8 bottom-4 rounded-full blur-2xl"
            />
            <div className="landing-preview-window relative overflow-hidden rounded-2xl border bg-card">
                <BrowserTitleBar />
                <div className="landing-preview-strip flex min-w-0 items-center justify-between gap-2 border-b bg-card">
                    <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-primary">
                        <Grid2X2 aria-hidden="true" className="shrink-0" />
                        Energy workspace
                    </span>
                    <Badge
                        variant="secondary"
                        className="landing-preview-sample shrink-0 rounded-xl"
                    >
                        Sample preview
                    </Badge>
                </div>
                <div className="flex min-w-0 bg-background">
                    <div
                        aria-hidden="true"
                        className="landing-preview-rail relative z-10 hidden shrink-0 flex-col items-center rounded-t-xl bg-sidebar text-sidebar-foreground sm:flex"
                    >
                        <span className="landing-preview-active">
                            <LayoutDashboard />
                        </span>
                        <span>
                            <Building2 />
                        </span>
                        <span>
                            <BarChart3 />
                        </span>
                        <span>
                            <ClipboardCheck />
                        </span>
                    </div>
                    <div className="landing-preview-body min-w-0 flex-1">
                        <div className="landing-preview-heading flex min-w-0 flex-wrap items-center justify-between gap-3">
                            <p className="font-semibold tracking-tight">
                                Building overview
                            </p>
                            <span className="landing-preview-selector inline-flex items-center rounded-xl border bg-card">
                                <Building2
                                    aria-hidden="true"
                                    className="shrink-0 text-primary"
                                />
                                Pilot building
                                <ChevronDown
                                    aria-hidden="true"
                                    className="ml-auto shrink-0"
                                />
                            </span>
                        </div>
                        <div className="landing-preview-kpis grid grid-cols-1 min-[480px]:grid-cols-3">
                            {[
                                { icon: Zap, label: 'Consumption' },
                                { icon: TrendingUp, label: 'Next month' },
                                { icon: FileCheck2, label: 'Verified data' },
                            ].map(({ icon: Icon, label }) => (
                                <div
                                    key={label}
                                    className="landing-preview-kpi min-w-0 rounded-xl border bg-card"
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="text-primary"
                                    />
                                    <p className="landing-preview-kpi-label">
                                        {label}
                                    </p>
                                    <p className="landing-preview-value font-medium text-primary">
                                        <span aria-hidden="true">—</span>
                                        <span className="sr-only">
                                            No sample value
                                        </span>
                                    </p>
                                </div>
                            ))}
                        </div>
                        <PreviewChart />
                        <p className="landing-preview-note flex items-center">
                            <FileCheck2
                                aria-hidden="true"
                                className="shrink-0 text-primary"
                            />
                            Verified records inform analysis and forecasting.
                        </p>
                    </div>
                </div>
            </div>
            <figcaption
                id="preview-caption"
                className="relative mt-5 text-center text-xs leading-5 text-muted-foreground"
            >
                Illustrative preview · No live account or consumption data
                displayed.
            </figcaption>
        </figure>
    );
}
