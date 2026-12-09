import { Info, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

export function formatMonth(period: string) {
    return new Intl.DateTimeFormat('en-PH', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${period.slice(0, 7)}-01T00:00:00Z`));
}

export function MetricCard({
    title,
    value,
    description,
    icon: Icon,
    compact = false,
}: {
    title: string;
    value: string | number;
    description: string;
    icon: LucideIcon;
    compact?: boolean;
}) {
    return (
        <Card className="min-w-0 rounded-xl border-border bg-card shadow-none">
            <CardContent
                className={
                    compact
                        ? 'flex flex-col gap-1.5 p-3'
                        : 'flex flex-col gap-2 px-5 py-4'
                }
            >
                <div
                    className={
                        compact
                            ? 'flex items-center justify-between gap-2'
                            : 'flex items-center justify-between gap-3'
                    }
                >
                    <h2 className="text-xs font-semibold text-muted-foreground">
                        {title}
                    </h2>
                    <span
                        className={`flex shrink-0 items-center justify-center rounded-lg bg-secondary text-primary ${compact ? 'size-7' : 'size-9'}`}
                    >
                        <Icon aria-hidden="true" className="size-4" />
                    </span>
                </div>
                <p
                    className={
                        compact
                            ? 'text-lg leading-6 font-bold break-words'
                            : 'text-[23px] leading-8 font-bold break-words'
                    }
                >
                    {value}
                </p>
                <p className="text-[11px] text-muted-foreground">
                    {description}
                </p>
            </CardContent>
        </Card>
    );
}

export function InfoDialog({
    label,
    title,
    description,
    children,
}: {
    label: string;
    title: string;
    description?: string;
    children?: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 rounded-full text-muted-foreground hover:text-primary"
                        aria-label={label}
                        onClick={() => setOpen(true)}
                    >
                        <Info aria-hidden="true" className="size-4" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
            </Tooltip>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription>
                            {description ??
                                'Review the guidance for this section.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 text-sm">{children}</div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setOpen(false)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function TablePager({
    label,
    noun,
    total,
    page,
    onPageChange,
}: {
    label: string;
    noun: string;
    total: number;
    page: number;
    onPageChange: (page: number) => void;
}) {
    const pages = Math.max(1, Math.ceil(total / 10));
    return (
        <nav
            aria-label={label}
            className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
            <p className="text-sm text-muted-foreground">
                Showing {total ? (page - 1) * 10 + 1 : 0}–
                {Math.min(page * 10, total)} of {total} {noun} · Page {page} of{' '}
                {pages}
            </p>
            <div className="flex gap-2">
                <Button
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    disabled={page >= pages}
                    onClick={() => onPageChange(page + 1)}
                >
                    Next
                </Button>
            </div>
        </nav>
    );
}
