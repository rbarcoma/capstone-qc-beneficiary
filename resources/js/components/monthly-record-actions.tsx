import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import VerificationController from '@/actions/App/Http/Controllers/VerificationController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MonthlyRecordRow } from '@/types';

type Revision = {
    id: number;
    reason: string;
    actor_id: number | null;
    created_at: string;
    before: Record<string, string | number | null>;
    after: Record<string, string | number | null>;
};
type History = { data: Revision[]; next_page_url: string | null };
const fields = [
    { key: 'kwh', label: 'Energy kWh', step: '0.001' },
    { key: 'billed_demand_kw', label: 'Billed demand kW', step: '0.001' },
    { key: 'cost_php', label: 'Cost PHP', step: '0.01' },
    { key: 'power_factor', label: 'Power factor', step: '0.0001' },
] as const;

const revisionFields: Record<string, string> = {
    month: 'Billing month',
    kwh: 'Energy kWh',
    billed_demand_kw: 'Billed demand kW',
    cost_php: 'Cost PHP',
    power_factor: 'Power factor',
    notes: 'Notes',
    verification_status: 'Status',
};

function changedFields(revision: Revision) {
    return Object.keys(revisionFields).filter((field) => {
        const before = revision.before[field];
        const after = revision.after[field];
        if (before != null && after != null) {
            if (fields.some((item) => item.key === field))
                return Number(before) !== Number(after);
            if (field === 'month')
                return (
                    String(before).slice(0, 10) !== String(after).slice(0, 10)
                );
        }
        return (before ?? '') !== (after ?? '');
    });
}

export function MonthlyRecordActions({ record }: { record: MonthlyRecordRow }) {
    const [mode, setMode] = useState<
        'verify' | 'correct' | 'history' | 'remove' | null
    >(null);
    const [history, setHistory] = useState<History | null>(null);
    const [historyError, setHistoryError] = useState('');
    const verification = useForm({
        version: record.version,
        confirmed_against_bill: false,
    });
    const rejection = useForm({ version: record.version, reason: '' });
    const removal = useForm({ version: record.version });
    const correction = useForm({
        month: record.month,
        version: record.version,
        kwh: record.kwh,
        billed_demand_kw: record.billedDemandKw ?? '',
        cost_php: record.costPhp ?? '',
        power_factor: record.powerFactor ?? '',
        notes: record.notes ?? '',
        reason: '',
    });

    const busy =
        verification.processing ||
        correction.processing ||
        rejection.processing ||
        removal.processing;

    const loadHistory = async (url: string) => {
        setHistory(null);
        setHistoryError('');
        try {
            const response = await fetch(url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });
            if (!response.ok)
                throw new Error('Unable to load correction history.');
            setHistory((await response.json()) as History);
        } catch {
            setHistoryError(
                'Unable to load correction history. Refresh and try again.',
            );
        }
    };

    const open = (nextMode: 'verify' | 'correct' | 'history' | 'remove') => {
        verification.clearErrors();
        correction.clearErrors();
        rejection.clearErrors();
        removal.clearErrors();
        rejection.setData({ version: record.version, reason: '' });
        removal.setData({ version: record.version });
        verification.setData({
            version: record.version,
            confirmed_against_bill: false,
        });
        correction.setData({
            month: record.month,
            version: record.version,
            kwh: record.kwh,
            billed_demand_kw: record.billedDemandKw ?? '',
            cost_php: record.costPhp ?? '',
            power_factor: record.powerFactor ?? '',
            notes: record.notes ?? '',
            reason: '',
        });
        setMode(nextMode);
        if (nextMode === 'history')
            void loadHistory(VerificationController.history.url(record.id));
    };

    return record.canCorrect || record.canVerify ? (
        <>
            <div className="mt-2 flex flex-wrap gap-2">
                {record.verificationStatus === 'draft' && (
                    <Button
                        size="sm"
                        disabled={!record.canVerify}
                        title={
                            !record.canVerify
                                ? 'A different person must verify the latest entered values.'
                                : undefined
                        }
                        onClick={() => open('verify')}
                    >
                        Review
                    </Button>
                )}
                {record.canCorrect && (
                    <>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => open('correct')}
                        >
                            Edit
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => open('history')}
                        >
                            View
                        </Button>
                    </>
                )}
                {record.canRemove && (
                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => open('remove')}
                    >
                        Remove
                    </Button>
                )}
            </div>
            <Dialog
                open={mode !== null}
                onOpenChange={(value) => {
                    if (!value && !busy) setMode(null);
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {mode === 'verify'
                                ? 'Review monthly record'
                                : mode === 'correct'
                                  ? 'Edit monthly record'
                                  : mode === 'remove'
                                    ? 'Remove rejected record'
                                    : 'Billing record details'}
                        </DialogTitle>
                        <DialogDescription>
                            {record.month.slice(0, 7)} · {record.meterLabel}.
                            Compare values with the original billing statement.
                        </DialogDescription>
                    </DialogHeader>
                    {(mode === 'verify' || mode === 'history') && (
                        <dl className="grid grid-cols-2 gap-2 text-sm">
                            <dt>Billing month</dt>
                            <dd>{record.month.slice(0, 7)}</dd>
                            <dt>Status</dt>
                            <dd className="capitalize">
                                {record.verificationStatus}
                            </dd>
                            {fields.map((field) => (
                                <div key={field.key} className="contents">
                                    <dt>{field.label}</dt>
                                    <dd>
                                        {{
                                            kwh: record.kwh,
                                            billed_demand_kw:
                                                record.billedDemandKw,
                                            cost_php: record.costPhp,
                                            power_factor: record.powerFactor,
                                        }[field.key] ?? 'Not provided'}
                                    </dd>
                                </div>
                            ))}
                            <dt>Notes</dt>
                            <dd className="min-w-0 break-words">
                                {record.notes ?? 'None'}
                            </dd>
                        </dl>
                    )}
                    {mode === 'verify' && (
                        <form
                            id={`verify-${record.id}`}
                            className="space-y-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                verification.post(
                                    VerificationController.verify.url(
                                        record.id,
                                    ),
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setMode(null);
                                            toast.success(
                                                'Monthly record independently verified.',
                                            );
                                        },
                                    },
                                );
                            }}
                        >
                            <div className="flex items-start gap-2">
                                <Checkbox
                                    id={`confirmed-${record.id}`}
                                    checked={
                                        verification.data.confirmed_against_bill
                                    }
                                    onCheckedChange={(value) =>
                                        verification.setData(
                                            'confirmed_against_bill',
                                            value === true,
                                        )
                                    }
                                />
                                <Label htmlFor={`confirmed-${record.id}`}>
                                    I checked these values against the original
                                    bill.
                                </Label>
                            </div>
                            <Errors errors={verification.errors} />
                            {record.canReject && (
                                <div className="space-y-1.5 border-t pt-4">
                                    <Label
                                        htmlFor={`reject-reason-${record.id}`}
                                    >
                                        Reason for rejection
                                    </Label>
                                    <Input
                                        id={`reject-reason-${record.id}`}
                                        maxLength={2000}
                                        value={rejection.data.reason}
                                        onChange={(event) =>
                                            rejection.setData(
                                                'reason',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Required when rejecting. A rejected
                                        record can be edited or removed from
                                        active lists.
                                    </p>
                                    <Errors errors={rejection.errors} />
                                </div>
                            )}
                        </form>
                    )}
                    {mode === 'correct' && (
                        <form
                            id={`correct-${record.id}`}
                            className="space-y-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                correction.patch(
                                    VerificationController.correct.url(
                                        record.id,
                                    ),
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setMode(null);
                                            toast.success(
                                                'Correction recorded. Independent verification is required again.',
                                            );
                                        },
                                    },
                                );
                            }}
                        >
                            <p className="text-xs text-muted-foreground">
                                Meter assignment remains fixed. Previous values
                                are retained. The record returns to Draft and a
                                different person must verify the latest values.
                            </p>
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor={`correction-month-${record.id}`}
                                >
                                    Billing month
                                </Label>
                                <Input
                                    id={`correction-month-${record.id}`}
                                    type="month"
                                    required
                                    value={correction.data.month.slice(0, 7)}
                                    onChange={(event) =>
                                        correction.setData(
                                            'month',
                                            event.target.value
                                                ? `${event.target.value}-01`
                                                : '',
                                        )
                                    }
                                />
                            </div>
                            {fields.map((field) => (
                                <div key={field.key} className="space-y-1.5">
                                    <Label
                                        htmlFor={`correction-${record.id}-${field.key}`}
                                    >
                                        {field.label}
                                    </Label>
                                    <Input
                                        id={`correction-${record.id}-${field.key}`}
                                        type="number"
                                        min="0"
                                        step={field.step}
                                        max={
                                            field.key === 'power_factor'
                                                ? '1'
                                                : undefined
                                        }
                                        required={field.key === 'kwh'}
                                        value={correction.data[field.key]}
                                        onChange={(event) =>
                                            correction.setData(
                                                field.key,
                                                event.target.value,
                                            )
                                        }
                                    />
                                </div>
                            ))}
                            <Label htmlFor={`notes-${record.id}`}>Notes</Label>
                            <Input
                                id={`notes-${record.id}`}
                                value={correction.data.notes}
                                onChange={(event) =>
                                    correction.setData(
                                        'notes',
                                        event.target.value,
                                    )
                                }
                            />
                            <Label htmlFor={`reason-${record.id}`}>
                                Reason for edit
                            </Label>
                            <Input
                                id={`reason-${record.id}`}
                                required
                                maxLength={2000}
                                value={correction.data.reason}
                                onChange={(event) =>
                                    correction.setData(
                                        'reason',
                                        event.target.value,
                                    )
                                }
                            />
                            <Errors errors={correction.errors} />
                        </form>
                    )}
                    {mode === 'history' && (
                        <div className="space-y-3">
                            <h3 className="font-semibold">
                                Edit and review history
                            </h3>
                            {historyError ? (
                                <InputError
                                    role="alert"
                                    message={historyError}
                                />
                            ) : !history ? (
                                <p role="status">Loading history…</p>
                            ) : (
                                <>
                                    {history.data.length === 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            No records. No edits or rejections
                                            have been recorded.
                                        </p>
                                    )}
                                    {history.data.map((revision) => (
                                        <article
                                            key={revision.id}
                                            className="rounded-lg border p-3 text-xs"
                                        >
                                            <p className="font-semibold">
                                                Reason: {revision.reason}
                                            </p>
                                            <p className="my-2 text-muted-foreground">
                                                {new Date(
                                                    revision.created_at,
                                                ).toLocaleString()}{' '}
                                                · actor #
                                                {revision.actor_id ??
                                                    'removed user'}
                                            </p>
                                            <dl className="space-y-1">
                                                {changedFields(revision)
                                                    .length === 0 && (
                                                    <p>
                                                        No billing values
                                                        changed.
                                                    </p>
                                                )}
                                                {changedFields(revision).map(
                                                    (field) => (
                                                        <div
                                                            key={field}
                                                            className="break-words"
                                                        >
                                                            <dt className="inline font-semibold">
                                                                {
                                                                    revisionFields[
                                                                        field
                                                                    ]
                                                                }
                                                                :{' '}
                                                            </dt>
                                                            <dd className="inline">
                                                                {String(
                                                                    revision
                                                                        .before[
                                                                        field
                                                                    ] ?? '—',
                                                                )}{' '}
                                                                →{' '}
                                                                {String(
                                                                    revision
                                                                        .after[
                                                                        field
                                                                    ] ?? '—',
                                                                )}
                                                            </dd>
                                                        </div>
                                                    ),
                                                )}
                                            </dl>
                                        </article>
                                    ))}
                                    {history.next_page_url && (
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                void loadHistory(
                                                    history.next_page_url!,
                                                )
                                            }
                                        >
                                            Older history
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                    {mode === 'remove' && (
                        <div className="space-y-3">
                            <p className="text-sm">
                                Remove this rejected record from active lists?
                                Its billing details, reasons and history will be
                                retained for audit.
                            </p>
                            <Errors errors={removal.errors} />
                        </div>
                    )}
                    <DialogFooter>
                        <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() => setMode(null)}
                        >
                            Close
                        </Button>
                        {mode === 'verify' && record.canReject && (
                            <Button
                                variant="destructive"
                                disabled={busy || !rejection.data.reason.trim()}
                                onClick={() =>
                                    rejection.post(
                                        VerificationController.reject.url(
                                            record.id,
                                        ),
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                setMode(null);
                                                toast.success(
                                                    'Monthly record rejected.',
                                                );
                                            },
                                        },
                                    )
                                }
                            >
                                Reject
                            </Button>
                        )}
                        {mode === 'remove' && (
                            <Button
                                variant="destructive"
                                disabled={busy}
                                onClick={() =>
                                    removal.delete(
                                        VerificationController.destroy.url(
                                            record.id,
                                        ),
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                setMode(null);
                                                toast.success(
                                                    'Rejected record removed from active lists.',
                                                );
                                            },
                                        },
                                    )
                                }
                            >
                                Remove
                            </Button>
                        )}
                        {mode === 'verify' && (
                            <Button
                                type="submit"
                                form={`verify-${record.id}`}
                                disabled={
                                    !verification.data.confirmed_against_bill ||
                                    busy
                                }
                            >
                                Confirm
                            </Button>
                        )}
                        {mode === 'correct' && (
                            <Button
                                type="submit"
                                form={`correct-${record.id}`}
                                disabled={busy}
                            >
                                Save changes
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    ) : null;
}

function Errors({ errors }: { errors: Record<string, string> }) {
    return Object.keys(errors).length > 0 ? (
        <div role="alert" className="space-y-1">
            {Object.entries(errors).map(([key, message]) => (
                <InputError key={key} message={message} />
            ))}
        </div>
    ) : null;
}
