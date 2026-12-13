import { Head, usePage } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowRight,
    Building2,
    ChartNoAxesCombined,
    FileCheck2,
    LockKeyhole,
    Mail,
    TrendingUp,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
    faqs,
    features,
    integrity,
    landingContact,
    roles,
    trustItems,
    workflow,
} from '@/components/landing/content';
import { LandingHeader } from '@/components/landing/header';
import {
    AccessButton,
    Brand,
    SectionHeading,
} from '@/components/landing/shared';
import { WorkspacePreview } from '@/components/landing/workspace-preview';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import '@/components/landing/landing.css';

const description =
    'A building-level workspace for Quezon City Hall energy analytics, next-month forecasting, and evidence-based decision support.';

function About() {
    return (
        <section
            id="about"
            tabIndex={-1}
            aria-labelledby="about-title"
            className="landing-section landing-container"
        >
            <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
                <div>
                    <SectionHeading
                        id="about-title"
                        eyebrow="A clearer monthly picture"
                    >
                        One workspace.
                        <br />
                        Better-informed decisions.
                    </SectionHeading>
                    <p
                        className="-mt-4 max-w-xl leading-7 text-muted-foreground"
                        data-reveal
                    >
                        QC Energy DSS brings monthly building records,
                        analytics, forecasting, and decision evidence together
                        for Quezon City Hall staff. The scope starts with City
                        Hall buildings, including the Highrise and Treasury
                        pilot, rather than households or citywide consumers.
                    </p>
                    <div
                        className="mt-8 border-l-2 border-chart-3 pl-5"
                        data-reveal
                    >
                        <p className="text-xl font-semibold tracking-tight text-primary">
                            Forecasting estimates; rules explain.
                        </p>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            Evidence supports the review. People make the
                            decision.
                        </p>
                    </div>
                </div>
                <div className="space-y-6 lg:pt-2">
                    {[
                        {
                            icon: ChartNoAxesCombined,
                            title: 'A clear view of the past',
                            text: 'Understand verified consumption, monthly patterns, and building comparisons in context.',
                        },
                        {
                            icon: TrendingUp,
                            title: 'A dependable next-month estimate',
                            text: 'Review Linear Regression estimates when verified history meets the eligibility requirements.',
                        },
                        {
                            icon: FileCheck2,
                            title: 'Advice you can understand',
                            text: 'Review supporting evidence. Recommendations depend on authorized policies and eligible data.',
                        },
                    ].map(({ icon: Icon, title, text }) => (
                        <div
                            key={title}
                            className="flex gap-4 rounded-xl border bg-card p-5 sm:p-6"
                            data-reveal
                        >
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                <Icon aria-hidden="true" className="size-5" />
                            </span>
                            <div>
                                <h3 className="text-base font-semibold">
                                    {title}
                                </h3>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                    {text}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Features() {
    return (
        <section
            id="features"
            tabIndex={-1}
            aria-labelledby="features-title"
            className="landing-section border-y bg-card"
        >
            <div className="landing-container">
                <SectionHeading
                    id="features-title"
                    eyebrow="Connected capabilities"
                    description="Follow the monthly record from intake to evidence, estimates, and human review. Availability depends on your role, eligible data, and applicable authorizations."
                >
                    From records to a reasoned next step
                </SectionHeading>
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {features.map(
                        ({ icon: Icon, title, description: text, status }) => (
                            <Card
                                key={title}
                                className="landing-lift gap-0 bg-background/40 shadow-none"
                                data-reveal
                            >
                                <CardContent className="flex h-full flex-col">
                                    <span className="mb-5 flex size-11 items-center justify-center rounded-xl border bg-card text-primary">
                                        <Icon
                                            aria-hidden="true"
                                            className="size-5"
                                        />
                                    </span>
                                    <h3 className="text-lg leading-6 font-semibold tracking-tight">
                                        {title}
                                    </h3>
                                    <p className="mt-3 mb-6 text-sm leading-6 text-muted-foreground">
                                        {text}
                                    </p>
                                    <Badge
                                        variant="secondary"
                                        className="mt-auto whitespace-normal"
                                    >
                                        {status}
                                    </Badge>
                                </CardContent>
                            </Card>
                        ),
                    )}
                    <div
                        className="flex flex-col justify-center rounded-xl border border-dashed p-6 md:col-span-2 lg:col-span-1"
                        data-reveal
                    >
                        <LockKeyhole
                            aria-hidden="true"
                            className="mb-4 size-5 text-primary"
                        />
                        <p className="text-base font-semibold">
                            The right access for each role
                        </p>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            Accounts and module access are managed by your
                            system administrator.
                        </p>
                        <a
                            href="#roles"
                            className="landing-focus mt-4 inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-primary"
                        >
                            Explore roles
                            <ArrowRight aria-hidden="true" className="size-4" />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Workflow() {
    return (
        <section
            id="how-it-works"
            tabIndex={-1}
            aria-labelledby="workflow-title"
            className="landing-section landing-container"
        >
            <SectionHeading
                id="workflow-title"
                eyebrow="How it works"
                description="A deliberate monthly process, with verification before analysis and human review before action."
            >
                Four steps. A traceable process.
            </SectionHeading>
            <div
                className="rounded-2xl bg-sidebar p-6 text-sidebar-foreground shadow-xl shadow-primary/5 sm:p-8 lg:p-10"
                data-reveal
            >
                <ol className="grid gap-8 md:grid-cols-4 md:gap-6">
                    {workflow.map(
                        ({ icon: Icon, title, description: text }, index) => (
                            <li
                                key={title}
                                className="relative flex gap-4 md:flex-col md:gap-5"
                            >
                                {index < workflow.length - 1 && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute top-12 bottom-[-2rem] left-6 border-l border-sidebar-foreground/25 md:top-6 md:right-[-1.5rem] md:bottom-auto md:left-12 md:border-t md:border-l-0"
                                    />
                                )}
                                <span className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full border border-sidebar-foreground/30 bg-sidebar text-base font-semibold text-sidebar-primary">
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <div>
                                    <h3 className="flex items-center gap-2 pt-1 text-base font-semibold text-sidebar-primary">
                                        <Icon
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-chart-3"
                                        />
                                        {title}
                                    </h3>
                                    <p className="mt-3 text-sm leading-6">
                                        {text}
                                    </p>
                                </div>
                            </li>
                        ),
                    )}
                </ol>
            </div>
        </section>
    );
}

function Roles() {
    return (
        <section
            id="roles"
            tabIndex={-1}
            aria-labelledby="roles-title"
            className="landing-section border-y bg-card"
        >
            <div className="landing-container">
                <SectionHeading
                    id="roles-title"
                    eyebrow="Built for your responsibilities"
                    description="A shared view of building energy, with permissions that reflect each person's work. Account and module restrictions also apply."
                >
                    Different roles. A common picture.
                </SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {roles.map(({ icon: Icon, title, description: text }) => (
                        <Card
                            key={title}
                            className="landing-lift shadow-none"
                            data-reveal
                        >
                            <CardContent>
                                <Icon
                                    aria-hidden="true"
                                    className="mb-5 size-6 text-primary"
                                />
                                <h3 className="text-base font-semibold">
                                    {title}
                                </h3>
                                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                                    {text}
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </section>
    );
}

function PilotScope() {
    return (
        <section
            id="pilot-scope"
            tabIndex={-1}
            aria-labelledby="pilot-title"
            className="landing-section landing-container"
        >
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
                <div>
                    <SectionHeading
                        id="pilot-title"
                        eyebrow="A focused pilot"
                        description="The pilot starts with two buildings in the Quezon City Hall Complex. Records stay connected to their building, meter, and billing month."
                    >
                        Building by building.
                        <br />
                        Month by month.
                    </SectionHeading>
                    <ol
                        aria-label="Data hierarchy"
                        className="flex flex-wrap items-center gap-x-2 gap-y-3 text-xs font-medium text-muted-foreground"
                        data-reveal
                    >
                        {[
                            'Complex',
                            'Buildings',
                            'Meters',
                            'Monthly Records',
                        ].map((label, index) => (
                            <li key={label} className="flex items-center gap-2">
                                <span className="rounded-md border bg-card px-2.5 py-2">
                                    {label}
                                </span>
                                {index < 3 && (
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />
                                )}
                            </li>
                        ))}
                    </ol>
                </div>
                <div data-reveal>
                    <p className="mb-4 flex items-center gap-2 text-sm font-semibold">
                        <Building2
                            aria-hidden="true"
                            className="size-4 text-primary"
                        />
                        Quezon City Hall Complex
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {['Highrise Building', 'Treasury Building'].map(
                            (name, index) => (
                                <Card
                                    key={name}
                                    className="landing-lift overflow-hidden shadow-none"
                                >
                                    <CardContent>
                                        <div
                                            aria-hidden="true"
                                            className="relative mb-5 flex h-32 items-end justify-center overflow-hidden rounded-lg bg-secondary"
                                        >
                                            <div className="absolute inset-x-5 bottom-4 border-t border-primary/15" />
                                            <svg
                                                viewBox="0 0 140 100"
                                                className="h-24 w-36 text-primary"
                                                fill="none"
                                            >
                                                {index === 0 ? (
                                                    <>
                                                        <path
                                                            d="M45 93V12H95V93M35 93H105M55 12V5H85V12"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                        />
                                                        <path
                                                            d="M57 25H65M75 25H83M57 39H65M75 39H83M57 53H65M75 53H83M57 67H65M75 67H83M66 93V81H74V93"
                                                            stroke="currentColor"
                                                            strokeWidth="3"
                                                        />
                                                    </>
                                                ) : (
                                                    <>
                                                        <path
                                                            d="M25 93V40L70 20L115 40V93M18 93H122M25 46H115M38 46V83M58 46V83M82 46V83M102 46V83M25 83H115"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                        />
                                                        <path
                                                            d="M45 33H95"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                        />
                                                    </>
                                                )}
                                            </svg>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="mb-3"
                                        >
                                            Pilot building
                                        </Badge>
                                        <h3 className="text-lg font-semibold tracking-tight">
                                            {name}
                                        </h3>
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            Quezon City Hall Complex
                                        </p>
                                    </CardContent>
                                </Card>
                            ),
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

function DataIntegrity() {
    return (
        <section
            id="data-integrity"
            tabIndex={-1}
            aria-labelledby="integrity-title"
            className="landing-section border-y bg-card"
        >
            <div className="landing-container">
                <SectionHeading
                    id="integrity-title"
                    eyebrow="Data integrity & trust"
                    description="Useful evidence starts with clear boundaries: verified inputs, independent review, recorded changes, and accountable decisions."
                >
                    Confidence starts with the process
                </SectionHeading>
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                    {integrity.map(
                        ({ icon: Icon, title, description: text }) => (
                            <div key={title} data-reveal>
                                <span className="mb-5 flex size-11 items-center justify-center rounded-full bg-secondary text-primary">
                                    <Icon
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                </span>
                                <h3 className="text-base font-semibold">
                                    {title}
                                </h3>
                                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                                    {text}
                                </p>
                            </div>
                        ),
                    )}
                </div>
            </div>
        </section>
    );
}

function FAQ() {
    return (
        <section
            id="faq"
            tabIndex={-1}
            aria-labelledby="faq-title"
            className="landing-section landing-container"
        >
            <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
                <SectionHeading
                    id="faq-title"
                    eyebrow="Frequently asked questions"
                    description="A few things to know before you enter the workspace."
                >
                    Clear answers.
                    <br />
                    Clear expectations.
                </SectionHeading>
                <Accordion
                    type="single"
                    collapsible
                    className="rounded-xl border bg-card px-5 sm:px-6"
                    data-reveal
                >
                    {faqs.map(({ question, answer }, index) => (
                        <AccordionItem
                            key={question}
                            value={`question-${index}`}
                            className="last:border-b-0"
                        >
                            <AccordionTrigger className="min-h-16 py-5 text-left text-base font-medium">
                                {question}
                            </AccordionTrigger>
                            <AccordionContent className="pb-6 text-sm leading-7 text-muted-foreground">
                                {answer}
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </div>
        </section>
    );
}

function Footer() {
    return (
        <footer
            id="contact"
            tabIndex={-1}
            aria-labelledby="contact-title"
            className="border-t bg-card"
        >
            <div className="landing-container py-10 sm:py-12">
                <div className="grid gap-10 md:grid-cols-2 md:gap-16">
                    <div>
                        <Brand />
                        <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">
                            Energy analytics, next-month forecasting, and
                            decision support for Quezon City Hall buildings.
                        </p>
                    </div>
                    <div className="min-w-0">
                        <p className="landing-eyebrow mb-3">Contact</p>
                        <h2
                            id="contact-title"
                            className="text-xl font-semibold tracking-tight sm:text-2xl"
                        >
                            Account requests &amp; support
                        </h2>
                        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                            For account access or help using the workspace,
                            contact your system administrator.
                        </p>
                        <address className="mt-5 flex items-start gap-3 rounded-xl border bg-background p-4 not-italic">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                <Mail aria-hidden="true" className="size-5" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold">
                                    {landingContact.name}
                                </p>
                                {landingContact.isPlaceholder ? (
                                    <>
                                        <p className="mt-2 text-sm font-medium [overflow-wrap:anywhere] text-primary">
                                            {landingContact.email}
                                        </p>
                                        <Badge
                                            variant="secondary"
                                            className="mt-2"
                                        >
                                            Sample email
                                        </Badge>
                                        <p className="mt-2 text-xs leading-5 text-muted-foreground">
                                            Official contact details will be
                                            confirmed.
                                        </p>
                                    </>
                                ) : (
                                    <a
                                        href={`mailto:${landingContact.email}`}
                                        className="landing-focus block min-h-11 max-w-full rounded-sm py-2 text-sm leading-7 font-medium [overflow-wrap:anywhere] text-primary underline underline-offset-4"
                                    >
                                        {landingContact.email}
                                    </a>
                                )}
                            </div>
                        </address>
                    </div>
                </div>
                <Separator className="my-8" />
                <div className="flex flex-col justify-between gap-3 text-xs leading-5 text-muted-foreground sm:flex-row">
                    <p>
                        © {new Date().getFullYear()} QC Energy DSS · Quezon City
                        Hall
                    </p>
                    <p>Accounts and access are administrator-managed.</p>
                </div>
            </div>
        </footer>
    );
}

export default function Welcome() {
    const { auth } = usePage().props;
    const authenticated = Boolean(auth.user);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const elements =
            root.current?.querySelectorAll<HTMLElement>('[data-reveal]');
        if (!elements || !('IntersectionObserver' in window)) return;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach(({ isIntersecting, target }) => {
                    if (isIntersecting && target instanceof HTMLElement) {
                        target.dataset.revealState = 'visible';
                        observer.unobserve(target);
                    }
                });
            },
            { threshold: 0.08 },
        );
        elements.forEach((element) => {
            element.dataset.revealState = 'pending';
            observer.observe(element);
        });
        return () => {
            observer.disconnect();
            elements.forEach((element) => delete element.dataset.revealState);
        };
    }, []);

    return (
        <>
            <Head title="QC Energy DSS">
                <meta name="description" content={description} />
                <meta
                    property="og:title"
                    content="QC Energy DSS · Quezon City Hall"
                />
                <meta property="og:description" content={description} />
                <meta property="og:type" content="website" />
                <meta property="og:site_name" content="QC Energy DSS" />
            </Head>
            <div
                ref={root}
                className="landing-page min-h-screen bg-background text-foreground"
            >
                <a
                    href="#main-content"
                    className="landing-focus sr-only z-50 rounded-md bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Skip to content
                </a>
                <LandingHeader authenticated={authenticated} />
                <main id="main-content" tabIndex={-1}>
                    <section
                        id="home"
                        tabIndex={-1}
                        aria-labelledby="hero-title"
                        className="landing-hero relative overflow-hidden"
                    >
                        <div className="landing-container landing-hero-layout relative">
                            <div className="landing-hero-copy" data-reveal>
                                <p className="landing-eyebrow landing-hero-eyebrow flex items-center gap-3">
                                    <span
                                        aria-hidden="true"
                                        className="size-1.5 shrink-0 rounded-full bg-current"
                                    />
                                    Energy management workspace
                                </p>
                                <h1
                                    id="hero-title"
                                    className="landing-hero-title text-primary"
                                >
                                    <span className="block">
                                        Clearer energy{' '}
                                        <br className="hidden lg:block" />
                                        insights.
                                    </span>
                                    <span className="block text-foreground">
                                        Better-informed{' '}
                                        <br className="hidden lg:block" />
                                        decisions.
                                    </span>
                                </h1>
                                <p className="landing-hero-description text-muted-foreground">
                                    Bring Quezon City Hall’s building energy
                                    records into one workspace. Understand
                                    consumption, look ahead one month, and
                                    review the evidence behind each decision.
                                </p>
                                <div className="landing-hero-actions flex flex-wrap items-center gap-3">
                                    <AccessButton
                                        authenticated={authenticated}
                                        className="min-h-12 px-6"
                                    />
                                    <Button
                                        asChild
                                        variant="ghost"
                                        className="min-h-12 px-5"
                                    >
                                        <a href="#about">
                                            Learn more
                                            <ArrowDown
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </a>
                                    </Button>
                                </div>
                            </div>
                            <WorkspacePreview />
                        </div>
                    </section>
                    <div className="border-y bg-card">
                        <ul
                            aria-label="Workspace principles"
                            className="landing-container grid gap-x-6 gap-y-5 py-7 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr]"
                        >
                            {trustItems.map(({ icon: Icon, label }) => (
                                <li
                                    key={label}
                                    className="flex items-center gap-3 text-xs leading-5 font-medium text-muted-foreground"
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="size-5 shrink-0 text-primary"
                                    />
                                    {label}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <About />
                    <Features />
                    <Workflow />
                    <Roles />
                    <PilotScope />
                    <DataIntegrity />
                    <FAQ />
                    <section
                        aria-labelledby="cta-title"
                        className="landing-container pb-16 sm:pb-24"
                    >
                        <div
                            className="relative overflow-hidden rounded-2xl border bg-secondary p-6 sm:p-10 lg:p-12"
                            data-reveal
                        >
                            <div
                                aria-hidden="true"
                                className="absolute inset-y-0 left-0 w-1 bg-chart-3"
                            />
                            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                                <div>
                                    <h2
                                        id="cta-title"
                                        className="max-w-xl text-2xl leading-tight font-semibold tracking-tight text-balance text-primary sm:text-3xl"
                                    >
                                        Ready to review your building’s energy
                                        data?
                                    </h2>
                                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                                        Enter the workspace with your
                                        administrator-managed account.
                                    </p>
                                </div>
                                <AccessButton
                                    authenticated={authenticated}
                                    className="min-h-12 w-fit shrink-0 px-6"
                                />
                            </div>
                        </div>
                    </section>
                </main>
                <Footer />
            </div>
        </>
    );
}
