import { Menu } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { navigation, type SectionId } from './content';
import { AccessButton, Brand } from './shared';

export function LandingHeader({ authenticated }: { authenticated: boolean }) {
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [active, setActive] = useState<SectionId>('home');
    const focusSection = useRef<SectionId | null>(null);
    const menuTrigger = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const updateActive = () => {
            // The short footer cannot always reach the observer's upper band.
            if (
                window.scrollY + window.innerHeight >=
                document.documentElement.scrollHeight - 2
            ) {
                setActive('contact');
                return;
            }
            const sections = navigation.map(({ id }) => ({
                id,
                top:
                    document.getElementById(id)?.getBoundingClientRect().top ??
                    Infinity,
            }));
            const current = sections
                .filter(({ top }) => top <= window.innerHeight * 0.4)
                .at(-1);
            setActive(current?.id ?? 'home');
        };
        const updateScroll = () => {
            setScrolled(window.scrollY > 8);
            updateActive();
        };
        updateScroll();
        window.addEventListener('scroll', updateScroll, { passive: true });
        const observer = new IntersectionObserver(updateActive, {
            rootMargin: '-80px 0px -55% 0px',
            threshold: [0, 0.1, 0.5, 1],
        });
        navigation.forEach(({ id }) => {
            const section = document.getElementById(id);
            if (section) observer.observe(section);
        });
        const desktop = window.matchMedia('(min-width: 768px)');
        const closeOnDesktop = () => {
            if (desktop.matches) setOpen(false);
        };
        desktop.addEventListener('change', closeOnDesktop);
        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', updateScroll);
            desktop.removeEventListener('change', closeOnDesktop);
        };
    }, []);

    const links = (mobile = false) =>
        navigation.map(({ id, label }) => (
            <a
                key={id}
                href={`#${id}`}
                aria-current={active === id ? 'location' : undefined}
                onClick={() => {
                    if (mobile) {
                        focusSection.current = id;
                        setOpen(false);
                    }
                }}
                className={cn(
                    'landing-focus inline-flex min-h-11 items-center rounded-md text-sm font-medium transition-colors',
                    mobile ? 'px-4' : 'px-2 lg:px-2.5',
                    active === id
                        ? 'bg-secondary text-primary'
                        : 'text-muted-foreground hover:bg-secondary hover:text-primary',
                )}
            >
                {label}
            </a>
        ));

    return (
        <header
            className={cn(
                'landing-header sticky top-0 z-40 border-b bg-card/90 backdrop-blur-xl transition-shadow',
                scrolled ? 'border-border shadow-sm' : 'border-border/70',
            )}
        >
            <div className="landing-container landing-header-shell flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 md:py-4 xl:flex-nowrap">
                <Brand />
                <nav
                    aria-label="Main navigation"
                    className="order-3 hidden w-full items-center justify-center gap-1 pt-2 md:flex xl:order-none xl:w-auto xl:pt-0"
                >
                    {links()}
                </nav>
                <div className="landing-header-action hidden md:block">
                    <AccessButton authenticated={authenticated} />
                </div>
                <Sheet open={open} onOpenChange={setOpen}>
                    <SheetTrigger asChild>
                        <Button
                            ref={menuTrigger}
                            variant="outline"
                            size="icon"
                            aria-label="Open navigation menu"
                            className="size-11 md:hidden"
                        >
                            <Menu aria-hidden="true" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent
                        data-landing-sheet
                        className="w-[min(22rem,100%)] overflow-y-auto [&>button:last-child]:flex [&>button:last-child]:size-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center"
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            if (focusSection.current) {
                                document
                                    .getElementById(focusSection.current)
                                    ?.focus({ preventScroll: true });
                                focusSection.current = null;
                            } else if (
                                menuTrigger.current?.getClientRects().length
                            ) {
                                menuTrigger.current.focus({
                                    preventScroll: true,
                                });
                            }
                        }}
                    >
                        <SheetHeader className="pt-6 pr-16">
                            <SheetTitle>QC Energy DSS</SheetTitle>
                            <SheetDescription>
                                Explore the energy management workspace.
                            </SheetDescription>
                        </SheetHeader>
                        <nav
                            aria-label="Mobile navigation"
                            className="flex flex-col gap-1 px-4"
                        >
                            {links(true)}
                        </nav>
                        <div className="mt-4 px-4 pb-6">
                            <AccessButton
                                authenticated={authenticated}
                                className="w-full"
                                onClick={() => setOpen(false)}
                            />
                        </div>
                    </SheetContent>
                </Sheet>
            </div>
        </header>
    );
}
