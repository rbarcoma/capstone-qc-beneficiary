import {
    Activity,
    BarChart3,
    Building2,
    ClipboardCheck,
    FileCheck2,
    FileDown,
    Fingerprint,
    FolderInput,
    HandCoins,
    ListChecks,
    LockKeyhole,
    ShieldCheck,
    Sun,
    TrendingUp,
    UserCog,
    Users,
    Wrench,
} from 'lucide-react';

export const navigation = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'features', label: 'Features' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'roles', label: 'Roles' },
    { id: 'faq', label: 'FAQ' },
    { id: 'contact', label: 'Contact' },
] as const;

export type SectionId = (typeof navigation)[number]['id'];

export const landingContact: {
    name: string;
    email: string;
    isPlaceholder: boolean;
} = {
    name: 'System administrator',
    // TODO: confirm with QC Hall before publishing a contact address.
    email: 'example@gmail.com',
    isPlaceholder: true,
};

export const trustItems = [
    { icon: Building2, label: 'Pilot: Highrise & Treasury Buildings' },
    { icon: FileCheck2, label: 'Verified records only' },
    { icon: Users, label: 'Human-reviewed decisions' },
    { icon: LockKeyhole, label: 'Role-based access' },
];

export const features = [
    {
        icon: BarChart3,
        title: 'Energy Analytics & Building Comparison',
        description:
            'Explore verified monthly trends and compare buildings across common periods, with context.',
        status: 'Verified records',
    },
    {
        icon: TrendingUp,
        title: 'Next-Month Forecasting & Model Evaluation',
        description:
            'Review Linear Regression estimates and recorded evaluation evidence when history is eligible.',
        status: 'One eligible month',
    },
    {
        icon: FolderInput,
        title: 'Data Management & Verification',
        description:
            'Upload or encode monthly records, then have a different authorized person verify them.',
        status: 'Independent review',
    },
    {
        icon: ListChecks,
        title: 'Decision Support & Action Tracker',
        description:
            'Review evidence and follow up on decisions. Recommendations depend on authorized policies and eligible data.',
        status: 'Policy-dependent',
    },
    {
        icon: Sun,
        title: 'Solar & Scenarios',
        description:
            'Explore explicit what-if assumptions and screening-level solar estimates alongside the issued forecast.',
        status: 'Screening-level only',
    },
    {
        icon: HandCoins,
        title: 'Budget Planning',
        description:
            'Review next-month cost estimates when a current forecast and separately authorized tariff are available.',
        status: 'Read-only',
    },
    {
        icon: FileDown,
        title: 'Reports (PDF/Excel)',
        description:
            'Download internal reports and supporting evidence within your role and building access.',
        status: 'Internal use',
    },
    {
        icon: Activity,
        title: 'Audit Logs, Notifications & System Health',
        description:
            'Review recorded activity, in-app notices, and administrator diagnostics within your permissions.',
        status: 'Role-based access',
    },
];

export const workflow = [
    {
        icon: FolderInput,
        title: 'Upload',
        description:
            'Upload a monthly billing file or encode the record for the building.',
    },
    {
        icon: ClipboardCheck,
        title: 'Verify',
        description:
            'An independent authorized reviewer checks the record against the bill.',
    },
    {
        icon: TrendingUp,
        title: 'Analyze & Forecast',
        description:
            'Explore verified trends and estimate the next eligible month.',
    },
    {
        icon: ListChecks,
        title: 'Review & Act',
        description:
            'Review eligible advice, record decisions, and follow up on actions.',
    },
];

export const roles = [
    {
        icon: UserCog,
        title: 'Admin',
        description:
            'Manage accounts and registry, review audit logs, and inspect system health.',
    },
    {
        icon: ShieldCheck,
        title: 'Energy Manager',
        description:
            'Verify records, run forecasts, review recommendations, and record decisions.',
    },
    {
        icon: Wrench,
        title: 'Facilities Personnel',
        description: 'Upload or encode monthly records for assigned buildings.',
    },
    {
        icon: HandCoins,
        title: 'Budget Officer',
        description:
            'Review authorized cost estimates and download reports for budget planning.',
    },
    {
        icon: Users,
        title: 'Viewer / Executive',
        description:
            'View authorized dashboards, forecasts, recommendations, and reports.',
    },
];

export const integrity = [
    {
        icon: FileCheck2,
        title: 'Verified inputs',
        description:
            'Only verified months feed analytics and forecasts. Estimates cover one eligible month only.',
    },
    {
        icon: ShieldCheck,
        title: 'Independent verification',
        description:
            'The person who uploads or edits a record cannot verify their own latest changes.',
    },
    {
        icon: Fingerprint,
        title: 'Recorded evidence',
        description:
            'An audit trail preserves recorded uploads, reviews, corrections, and decisions.',
    },
    {
        icon: Users,
        title: 'People make decisions',
        description:
            'The system supports human judgment. Recommendations require authorized policies and eligible data.',
    },
];

export const faqs = [
    {
        question: 'How do I get an account?',
        answer: 'Contact your system administrator. Accounts and access are managed by an administrator; there is no public self-registration link.',
    },
    {
        question: 'What data does it use?',
        answer: 'It uses monthly building electricity records, including consumption and billed demand, with optional cost and power factor. Source-tracked weather supports preprocessing. Only verified monthly records feed official analytics and forecasts; synthetic previews remain separate.',
    },
    {
        question: 'How far ahead does it forecast?',
        answer: 'One eligible month ahead, per building. Linear Regression is the primary model, with baselines for comparison. Estimates are available only when verified history and other eligibility requirements are met.',
    },
    {
        question: 'Does the system make decisions for me?',
        answer: 'No. It presents evidence for authorized people to review. Recommendations depend on authorized policies and eligible data; people decide whether to accept, reject, defer, or follow up.',
    },
    {
        question: 'Who is it for / not for?',
        answer: 'It is for authorized Quezon City Hall staff and decision makers, starting with the Highrise and Treasury buildings. It does not cover households or citywide consumers. Solar estimates are screening-level and do not establish engineering feasibility.',
    },
];
