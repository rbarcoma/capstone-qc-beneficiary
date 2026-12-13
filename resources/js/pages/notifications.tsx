import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Bell,
    BellDot,
    CheckCheck,
    ClipboardCheck,
    Inbox,
    RefreshCw,
    TrendingUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import NotificationController from '@/actions/App/Http/Controllers/NotificationController';
import ForecastController from '@/actions/App/Http/Controllers/ForecastController';
import VerificationController from '@/actions/App/Http/Controllers/VerificationController';
import {
    formatMonth,
    InfoDialog,
    MetricCard,
} from '@/components/analytics-workspace';
import { EnergyFooter } from '@/components/energy-workspace';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type Notice = {
    key: string;
    kind: 'verification' | 'forecast';
    title: string;
    buildingCode: string;
    buildingName: string;
    month: string;
    sourceId: number;
    sourceVersion: number | null;
    sourceTime: string;
    readAt: string | null;
};
type Page = {
    filters: { state: string };
    metrics: { unread: number; verification: number; forecasts: number };
    notices: {
        data: Notice[];
        current_page: number;
        last_page: number;
        total: number;
        from: number | null;
        to: number | null;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    operationResult: string | null;
};

const rules = [
    {
        event: 'New or corrected month awaiting verification',
        recipients: 'Energy Manager',
        status: 'In-app',
        reason: 'Current draft records',
    },
    {
        event: 'Forecast ready',
        recipients: 'Energy Manager, Budget Officer',
        status: 'In-app',
        reason: 'Current eligible issued forecasts',
    },
    {
        event: 'High-priority recommendation',
        recipients: 'Energy Manager',
        status: 'Disabled',
        reason: 'Policy approval required',
    },
    {
        event: 'Overdue monthly upload',
        recipients: 'Facilities Personnel, Energy Manager',
        status: 'Not configured',
        reason: 'Due-date policy required',
    },
    {
        event: 'Forecast error above tolerance for 3 months',
        recipients: 'Energy Manager, Admin',
        status: 'Not configured',
        reason: 'Tolerance policy required',
    },
];

export default function Notifications() {
    const { filters, metrics, notices, operationResult } = usePage()
        .props as unknown as Page;
    const [readState, setReadState] = useState(filters.state || 'all');
    const [refreshing, setRefreshing] = useState(false);
    const form = useForm<{ keys: string[] }>({ keys: [] });
    const unread = notices.data
        .filter((item) => item.readAt === null)
        .map((item) => item.key);
    const total = metrics.verification + metrics.forecasts;
    useEffect(() => setReadState(filters.state || 'all'), [filters.state]);

    function markRead(keys: string[]) {
        form.transform(() => ({ keys }));
        form.post(NotificationController.markRead.url(), {
            preserveScroll: true,
        });
    }
    function applyState(state: string) {
        router.get(
            NotificationController.index.url(),
            state === 'all' ? {} : { state },
            {
                preserveScroll: true,
                onSuccess: () => form.clearErrors(),
            },
        );
    }

    return (
        <>
            <Head title="Notifications" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2e61a1] uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Notifications
                            </h1>
                            <InfoDialog
                                label="About this module"
                                title="About Notifications"
                                description="Review current operational notices for your role and keep track of what you have read."
                            >
                                <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                                    <li>
                                        Filter current notices by read state and
                                        open the source record for review.
                                    </li>
                                    <li>
                                        Mark one notice or the unread notices on
                                        this page as read. This only updates
                                        your personal read state; it does not
                                        verify a bill or accept a
                                        recommendation.
                                    </li>
                                    <li>
                                        The inbox reflects current records, not
                                        a delivery history. Verified drafts and
                                        superseded forecasts disappear;
                                        corrected record versions appear as new
                                        unread notices.
                                    </li>
                                </ul>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Notices depend on your role and access:
                                    Energy Managers receive verification
                                    notices; Energy Managers and Budget Officers
                                    receive forecast notices. Other roles have
                                    no current notice types.
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Email notifications and scheduled reminders
                                    are not yet configured.
                                </p>
                            </InfoDialog>
                        </div>
                    </div>
                    <Button
                        className="h-10 rounded-[9px] px-4 text-xs font-semibold"
                        onClick={() => markRead(unread)}
                        disabled={unread.length === 0 || form.processing}
                    >
                        <CheckCheck aria-hidden="true" className="size-4" />
                        {form.processing ? 'Saving…' : 'Mark page read'}
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        compact
                        title="Current notices"
                        value={total.toLocaleString('en-PH')}
                        description="All current notices for your role"
                        icon={Bell}
                    />
                    <MetricCard
                        compact
                        title="Unread notices"
                        value={metrics.unread.toLocaleString('en-PH')}
                        description="Not yet marked read by you"
                        icon={BellDot}
                    />
                    <MetricCard
                        compact
                        title="Awaiting verification"
                        value={metrics.verification.toLocaleString('en-PH')}
                        description="Current draft-record notices"
                        icon={ClipboardCheck}
                    />
                    <MetricCard
                        compact
                        title="Forecast ready"
                        value={metrics.forecasts.toLocaleString('en-PH')}
                        description="Current issued-forecast notices"
                        icon={TrendingUp}
                    />
                </div>

                <Card className="min-w-0 rounded-[13px] border-border bg-card shadow-none">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-[17px]">
                            Notification inbox
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <form
                                className="flex flex-wrap items-end gap-3"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    applyState(readState);
                                }}
                            >
                                <div className="w-full space-y-1.5 sm:w-52">
                                    <Label htmlFor="notice-state">
                                        Read state
                                    </Label>
                                    <Select
                                        value={readState}
                                        onValueChange={setReadState}
                                    >
                                        <SelectTrigger
                                            id="notice-state"
                                            className="h-10 w-full bg-card"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                All current notices
                                            </SelectItem>
                                            <SelectItem value="unread">
                                                Unread
                                            </SelectItem>
                                            <SelectItem value="read">
                                                Read
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    Apply
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={form.processing}
                                    onClick={() => {
                                        setReadState('all');
                                        applyState('all');
                                    }}
                                >
                                    Reset
                                </Button>
                            </form>
                            <Button
                                variant="outline"
                                disabled={refreshing || form.processing}
                                onClick={() =>
                                    router.reload({
                                        onStart: () => setRefreshing(true),
                                        onSuccess: () => form.clearErrors(),
                                        onFinish: () => setRefreshing(false),
                                    })
                                }
                            >
                                <RefreshCw
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                {refreshing ? 'Refreshing…' : 'Refresh inbox'}
                            </Button>
                        </div>
                        {Object.entries(form.errors).map(([key, message]) => (
                            <InputError
                                key={key}
                                message={message}
                                role="alert"
                            />
                        ))}
                        {operationResult && (
                            <p role="status" className="text-sm text-primary">
                                {operationResult}
                            </p>
                        )}

                        {notices.data.length > 0 ? (
                            <Table
                                aria-label="Notification inbox table"
                                className="min-w-[640px] table-fixed text-xs"
                            >
                                <TableHeader>
                                    <TableRow>
                                        <TableHead
                                            scope="col"
                                            className="h-10 w-[25%] bg-secondary px-3 text-[11px] text-primary"
                                        >
                                            Updated (Manila time)
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-10 w-[50%] bg-secondary px-3 text-[11px] text-primary"
                                        >
                                            Notification
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-10 w-[25%] bg-secondary px-3 text-[11px] text-primary"
                                        >
                                            Read state
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {notices.data.map((item) => (
                                        <TableRow
                                            key={item.key}
                                            className={
                                                item.readAt
                                                    ? 'align-top'
                                                    : 'bg-secondary/40 align-top'
                                            }
                                        >
                                            <TableCell className="px-3 py-4 align-top whitespace-normal">
                                                <time
                                                    dateTime={item.sourceTime}
                                                >
                                                    {new Date(
                                                        item.sourceTime,
                                                    ).toLocaleDateString(
                                                        'en-PH',
                                                        {
                                                            timeZone:
                                                                'Asia/Manila',
                                                            month: 'short',
                                                            day: 'numeric',
                                                            year: 'numeric',
                                                        },
                                                    )}
                                                    <span className="mt-1 block text-muted-foreground">
                                                        {new Date(
                                                            item.sourceTime,
                                                        ).toLocaleTimeString(
                                                            'en-PH',
                                                            {
                                                                timeZone:
                                                                    'Asia/Manila',
                                                                hour: 'numeric',
                                                                minute: '2-digit',
                                                            },
                                                        )}
                                                    </span>
                                                </time>
                                            </TableCell>
                                            <TableCell className="space-y-2 px-3 py-4 align-top whitespace-normal">
                                                <p
                                                    className={
                                                        item.readAt
                                                            ? 'font-medium'
                                                            : 'font-semibold'
                                                    }
                                                >
                                                    {item.title}
                                                </p>
                                                <p className="break-words">
                                                    {item.buildingName} ·{' '}
                                                    {formatMonth(item.month)}
                                                </p>
                                                <p className="text-muted-foreground">
                                                    {item.kind ===
                                                    'verification'
                                                        ? `Record #${item.sourceId} · version ${item.sourceVersion}. A different person must verify.`
                                                        : `Current issued run #${item.sourceId}.`}
                                                </p>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    <Link
                                                        href={
                                                            item.kind ===
                                                            'verification'
                                                                ? VerificationController.index(
                                                                      {
                                                                          query: {
                                                                              building:
                                                                                  item.buildingCode,
                                                                          },
                                                                      },
                                                                  )
                                                                : ForecastController.index(
                                                                      {
                                                                          query: {
                                                                              building:
                                                                                  item.buildingCode,
                                                                          },
                                                                      },
                                                                  )
                                                        }
                                                    >
                                                        Open source
                                                        <span className="sr-only">
                                                            : {item.title},{' '}
                                                            {item.buildingName},{' '}
                                                            {formatMonth(
                                                                item.month,
                                                            )}
                                                        </span>
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                            <TableCell className="space-y-2 px-3 py-4 align-top whitespace-normal">
                                                <Badge
                                                    variant={
                                                        item.readAt
                                                            ? 'outline'
                                                            : 'secondary'
                                                    }
                                                    className={
                                                        item.readAt
                                                            ? 'text-muted-foreground'
                                                            : 'text-primary'
                                                    }
                                                >
                                                    {item.readAt
                                                        ? 'Read'
                                                        : 'Unread'}
                                                </Badge>
                                                {!item.readAt && (
                                                    <div>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                markRead([
                                                                    item.key,
                                                                ])
                                                            }
                                                            disabled={
                                                                form.processing
                                                            }
                                                        >
                                                            Mark read
                                                            <span className="sr-only">
                                                                : {item.title},{' '}
                                                                {
                                                                    item.buildingName
                                                                }
                                                                ,{' '}
                                                                {formatMonth(
                                                                    item.month,
                                                                )}
                                                            </span>
                                                        </Button>
                                                    </div>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div
                                className="rounded-lg border border-dashed px-5 py-8 text-center"
                                role="status"
                            >
                                <Inbox
                                    aria-hidden="true"
                                    className="mx-auto mb-3 size-6 text-muted-foreground"
                                />
                                <p className="text-sm font-semibold">
                                    {total === 0
                                        ? 'No current notifications'
                                        : 'No notices match this view'}
                                </p>
                                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                    {total === 0
                                        ? 'Notices appear here when current records match your role and access.'
                                        : filters.state
                                          ? 'Choose another read state or reset the filter to see all current notices.'
                                          : 'Refresh the inbox or return to a previous page to see current notices.'}
                                </p>
                            </div>
                        )}
                        <nav
                            aria-label="Notification pages"
                            className="flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                            <p className="text-muted-foreground">
                                Showing {notices.from ?? 0}–{notices.to ?? 0} of{' '}
                                {notices.total.toLocaleString('en-PH')} notices
                                · Page {notices.current_page} of{' '}
                                {notices.last_page}
                            </p>
                            <div className="flex gap-2">
                                {notices.prev_page_url ? (
                                    <Button asChild size="sm" variant="outline">
                                        <Link
                                            href={notices.prev_page_url}
                                            preserveScroll
                                        >
                                            Previous
                                        </Link>
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled
                                    >
                                        Previous
                                    </Button>
                                )}
                                {notices.next_page_url ? (
                                    <Button asChild size="sm" variant="outline">
                                        <Link
                                            href={notices.next_page_url}
                                            preserveScroll
                                        >
                                            Next
                                        </Link>
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled
                                    >
                                        Next
                                    </Button>
                                )}
                            </div>
                        </nav>
                    </CardContent>
                </Card>

                <Card className="min-w-0 rounded-[13px] border-border bg-card shadow-none">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-[17px]">
                            Notification rules and availability
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Table
                            aria-label="Notification rule availability table"
                            className="min-w-[600px] table-fixed text-xs"
                        >
                            <TableHeader>
                                <TableRow>
                                    <TableHead
                                        scope="col"
                                        className="h-10 w-[40%] bg-secondary px-3 text-[11px] text-primary"
                                    >
                                        Notice
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className="h-10 w-[30%] bg-secondary px-3 text-[11px] text-primary"
                                    >
                                        Recipients
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className="h-10 w-[30%] bg-secondary px-3 text-[11px] text-primary"
                                    >
                                        Availability
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rules.map((rule) => (
                                    <TableRow key={rule.event}>
                                        <TableCell className="px-3 py-3 whitespace-normal">
                                            {rule.event}
                                        </TableCell>
                                        <TableCell className="px-3 py-3 whitespace-normal">
                                            {rule.recipients}
                                        </TableCell>
                                        <TableCell className="space-y-1 px-3 py-3 whitespace-normal">
                                            <Badge
                                                variant={
                                                    rule.status === 'In-app'
                                                        ? 'secondary'
                                                        : 'outline'
                                                }
                                            >
                                                {rule.status}
                                            </Badge>
                                            <p className="text-muted-foreground">
                                                {rule.reason}
                                            </p>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>
        </>
    );
}
