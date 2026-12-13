import { useForm } from '@inertiajs/react';
import { LoaderCircle, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import BuildingsController from '@/actions/App/Http/Controllers/BuildingsController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type EditableMeter = {
    id: number;
    meralco_account_ref: string;
    tariff_class: string;
    status: string;
};

type SavedMeter = {
    id: number;
    accountReference: string;
    tariffClass: string | null;
    status: string;
};

// These controlled fields belong to the building form. Only Admin editing loads full references.
export default function RegistryMeterEditor({
    buildingId,
    disabled,
    meters,
    errors,
    onLoaded,
    onChange,
    onBusyChange,
    onConfirmingChange,
}: {
    buildingId: number;
    disabled: boolean;
    meters: EditableMeter[];
    errors: Record<string, string | undefined>;
    onLoaded: (meters: EditableMeter[]) => void;
    onChange: (meters: EditableMeter[]) => void;
    onBusyChange: (busy: boolean) => void;
    onConfirmingChange: (confirming: boolean) => void;
}) {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [removingId, setRemovingId] = useState<number | null>(null);
    const request = useRef<AbortController | null>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);
    const heading = useRef<HTMLHeadingElement | null>(null);
    const removal = useForm({ registry: '' });
    const busy = disabled || removal.processing;
    const load = useCallback(async () => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setLoadError('');
        try {
            const response = await fetch(
                BuildingsController.edit.url(buildingId),
                {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                },
            );
            if (!response.ok)
                throw new Error(
                    response.status === 403
                        ? 'Your access changed. Refresh the page before editing meters.'
                        : 'Saved meters could not be loaded. Please retry.',
                );
            if (
                !response.headers
                    .get('content-type')
                    ?.includes('application/json')
            )
                throw new Error(
                    'Your session changed. Sign in again before editing meters.',
                );
            const data: { meters: SavedMeter[] } = await response.json();
            if (!controller.signal.aborted)
                onLoaded(
                    data.meters.map((meter) => ({
                        id: meter.id,
                        meralco_account_ref: meter.accountReference,
                        tariff_class: meter.tariffClass ?? '',
                        status: meter.status,
                    })),
                );
        } catch (error) {
            if (!controller.signal.aborted)
                setLoadError(
                    error instanceof Error
                        ? error.message
                        : 'Saved meters could not be loaded.',
                );
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }, [buildingId, onLoaded]);
    useEffect(() => {
        void load();
        return () => request.current?.abort();
    }, [load]);
    useEffect(() => {
        onBusyChange(removal.processing);
        return () => onBusyChange(false);
    }, [removal.processing, onBusyChange]);
    useEffect(() => {
        onConfirmingChange(removingId !== null);
        return () => onConfirmingChange(false);
    }, [removingId, onConfirmingChange]);

    function change(
        index: number,
        field: 'meralco_account_ref' | 'tariff_class' | 'status',
        value: string,
    ) {
        onChange(
            meters.map((meter, position) =>
                position === index ? { ...meter, [field]: value } : meter,
            ),
        );
    }
    function remove() {
        if (busy || removingId === null) return;
        removal.delete(BuildingsController.destroyMeter.url(removingId), {
            preserveScroll: true,
            onSuccess: () => {
                onChange(meters.filter((meter) => meter.id !== removingId));
                setRemovingId(null);
                toast.success('Meter removed.');
                heading.current?.focus();
            },
        });
    }

    return (
        <section
            className="space-y-4 border-t pt-5"
            aria-labelledby="saved-meters-title"
        >
            <h3
                id="saved-meters-title"
                ref={heading}
                tabIndex={-1}
                className="text-sm font-semibold text-primary outline-none"
            >
                Meter details
            </h3>
            <InputError message={errors.meters} role="alert" />
            {loading ? (
                <p
                    role="status"
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                >
                    <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                    />
                    Loading saved meters…
                </p>
            ) : loadError ? (
                <div className="space-y-2">
                    <InputError message={loadError} role="alert" />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void load()}
                    >
                        <RefreshCw aria-hidden="true" className="size-4" />
                        Retry
                    </Button>
                </div>
            ) : meters.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No registered meter for this building.
                </p>
            ) : (
                meters.map((meter, index) => {
                    const prefix = `saved-meter-${meter.id}`;
                    const fieldError = (field: string) =>
                        errors[`meters.${index}.${field}`];
                    return (
                        <fieldset
                            key={meter.id}
                            disabled={busy}
                            className="min-w-0 space-y-3"
                        >
                            <legend
                                className={
                                    meters.length > 1
                                        ? 'px-1 text-xs font-semibold text-muted-foreground'
                                        : 'sr-only'
                                }
                            >
                                Meter #{meter.id}
                            </legend>
                            <div className="space-y-4 rounded-xl border bg-secondary/30 p-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor={`${prefix}-account`}>
                                        Meralco account reference
                                    </Label>
                                    <Input
                                        id={`${prefix}-account`}
                                        maxLength={255}
                                        autoComplete="off"
                                        value={meter.meralco_account_ref}
                                        onChange={(event) =>
                                            change(
                                                index,
                                                'meralco_account_ref',
                                                event.target.value,
                                            )
                                        }
                                        aria-invalid={
                                            !!fieldError('meralco_account_ref')
                                        }
                                        aria-describedby={
                                            fieldError('meralco_account_ref')
                                                ? `${prefix}-account-hint ${prefix}-account-error`
                                                : `${prefix}-account-hint`
                                        }
                                    />
                                    <p
                                        id={`${prefix}-account-hint`}
                                        className="text-xs text-muted-foreground"
                                    >
                                        Copy the reference from the billing
                                        statement. It will appear masked in the
                                        registry.
                                    </p>
                                    <InputError
                                        id={`${prefix}-account-error`}
                                        role="alert"
                                        message={fieldError(
                                            'meralco_account_ref',
                                        )}
                                    />
                                    <InputError
                                        role="alert"
                                        message={fieldError('id')}
                                    />
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor={`${prefix}-tariff`}>
                                            Tariff class (optional)
                                        </Label>
                                        <Input
                                            id={`${prefix}-tariff`}
                                            maxLength={255}
                                            value={meter.tariff_class}
                                            onChange={(event) =>
                                                change(
                                                    index,
                                                    'tariff_class',
                                                    event.target.value,
                                                )
                                            }
                                            aria-invalid={
                                                !!fieldError('tariff_class')
                                            }
                                            aria-describedby={
                                                fieldError('tariff_class')
                                                    ? `${prefix}-tariff-hint ${prefix}-tariff-error`
                                                    : `${prefix}-tariff-hint`
                                            }
                                        />
                                        <p
                                            id={`${prefix}-tariff-hint`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            Use the class on the bill, if
                                            available.
                                        </p>
                                        <InputError
                                            id={`${prefix}-tariff-error`}
                                            role="alert"
                                            message={fieldError('tariff_class')}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor={`${prefix}-status`}>
                                            Meter status
                                        </Label>
                                        <Select
                                            value={meter.status}
                                            onValueChange={(value) =>
                                                change(index, 'status', value)
                                            }
                                        >
                                            <SelectTrigger
                                                id={`${prefix}-status`}
                                                className="w-full"
                                                aria-invalid={
                                                    !!fieldError('status')
                                                }
                                                aria-describedby={
                                                    fieldError('status')
                                                        ? `${prefix}-status-hint ${prefix}-status-error`
                                                        : `${prefix}-status-hint`
                                                }
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="active">
                                                    Active
                                                </SelectItem>
                                                <SelectItem value="inactive">
                                                    Inactive
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <p
                                            id={`${prefix}-status-hint`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            Use Active for a meter currently in
                                            service.
                                        </p>
                                        <InputError
                                            id={`${prefix}-status-error`}
                                            role="alert"
                                            message={fieldError('status')}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="shrink-0 text-destructive-foreground"
                                    disabled={busy}
                                    aria-label={`Remove meter #${meter.id}`}
                                    onClick={(event) => {
                                        trigger.current = event.currentTarget;
                                        removal.clearErrors();
                                        setRemovingId(meter.id);
                                    }}
                                >
                                    <Trash2
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />
                                    Remove
                                </Button>
                            </div>
                            {removingId === meter.id && (
                                <div className="space-y-3 border-t pt-3">
                                    <p className="text-sm leading-6">
                                        Remove this meter? Meters with billing
                                        history cannot be removed; mark them
                                        inactive instead.
                                    </p>
                                    <InputError
                                        role="alert"
                                        message={removal.errors.registry}
                                    />
                                    <div className="flex flex-wrap justify-end gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            autoFocus
                                            disabled={busy}
                                            onClick={() => {
                                                setRemovingId(null);
                                                removal.clearErrors();
                                                trigger.current?.focus();
                                            }}
                                        >
                                            Cancel removal
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            disabled={busy}
                                            onClick={remove}
                                        >
                                            {removal.processing
                                                ? 'Removing…'
                                                : 'Confirm meter removal'}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </fieldset>
                    );
                })
            )}
        </section>
    );
}
