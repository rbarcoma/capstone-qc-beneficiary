import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { dashboard, home, login } from '@/routes';

export function Brand() {
    return (
        <Link
            href={home()}
            aria-label="QC Energy DSS home"
            className="landing-focus landing-brand inline-flex shrink-0 items-center gap-3 rounded-md"
        >
            <span
                aria-hidden="true"
                className="landing-brand-mark flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold tracking-tight text-primary-foreground shadow-sm"
            >
                QC
            </span>
            <span>
                <span className="landing-brand-name block text-sm font-semibold tracking-tight text-primary">
                    QC Energy DSS
                </span>
                <span className="landing-brand-subtitle block text-xs text-muted-foreground">
                    Quezon City Hall
                </span>
            </span>
        </Link>
    );
}

export function AccessButton({
    authenticated,
    className,
    onClick,
}: {
    authenticated: boolean;
    className?: string;
    onClick?: () => void;
}) {
    return (
        <Button asChild className={cn('min-h-11 px-5', className)}>
            <Link
                href={authenticated ? dashboard() : login()}
                onClick={onClick}
            >
                {authenticated ? 'Go to Dashboard' : 'Sign In'}
                <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
        </Button>
    );
}

export function SectionHeading({
    id,
    eyebrow,
    children,
    description,
}: {
    id: string;
    eyebrow: string;
    children: ReactNode;
    description?: string;
}) {
    return (
        <div className="mb-10 max-w-2xl" data-reveal>
            <p className="landing-eyebrow mb-3">{eyebrow}</p>
            <h2
                id={id}
                className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl"
            >
                {children}
            </h2>
            {description && (
                <p className="mt-4 text-base leading-7 text-muted-foreground">
                    {description}
                </p>
            )}
        </div>
    );
}
