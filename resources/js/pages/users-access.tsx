import { Head, usePage } from '@inertiajs/react';
import { Clock3, Info, UserCheck, Users, UserX } from 'lucide-react';
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { usersAccess } from '@/routes';
import type { UsersAccessData } from '@/types';
import UserManagement from '@/components/user-management';

export default function UsersAccess() {
    const data = usePage().props as unknown as UsersAccessData;
    const { counts, matrix } = data;
    const [aboutOpen, setAboutOpen] = useState(false);
    const [permissionsOpen, setPermissionsOpen] = useState(false);
    const summaries = [
        {
            title: 'Total Users',
            count: counts.total,
            icon: Users,
            description: 'All registered user accounts.',
        },
        {
            title: 'Active Users',
            count: counts.active,
            icon: UserCheck,
            description: 'Enabled accounts with setup complete.',
        },
        {
            title: 'Awaiting Setup',
            count: counts.setupRequired,
            icon: Clock3,
            description: 'Password setup pending or expired.',
        },
        {
            title: 'Deactivated Users',
            count: counts.deactivated,
            icon: UserX,
            description: 'Disabled accounts that cannot sign in.',
        },
    ];

    return (
        <>
            <Head title="Users & Access" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <UserManagement
                    data={data}
                    pageInfo={
                        <ModuleInfoButton
                            label="About this module"
                            onClick={() => setAboutOpen(true)}
                        />
                    }
                    accountsInfo={
                        <ModuleInfoButton
                            label="View role-based permissions"
                            onClick={() => setPermissionsOpen(true)}
                        />
                    }
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {summaries.map((summary) => (
                            <Card
                                key={summary.title}
                                className="rounded-[12px] border-border bg-card shadow-none"
                            >
                                <CardContent className="flex flex-col gap-2 px-5 py-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <h2 className="text-[12px] font-semibold text-muted-foreground">
                                            {summary.title}
                                        </h2>
                                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                            <summary.icon
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </span>
                                    </div>
                                    <p className="text-[23px] leading-8 font-bold text-foreground">
                                        {summary.count.toLocaleString()}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">
                                        {summary.description}
                                    </p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </UserManagement>

                <footer className="border-t border-border pt-4 pb-2">
                    <p className="text-[11px] leading-4 text-muted-foreground">
                        QC Energy Intelligence • Quezon City Hall Energy
                        Analytics, Forecasting, and Decision Support System.
                        Reference: technical proposal dated October 25, 2026.
                    </p>
                </footer>
            </div>
            <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>About Users &amp; Access</DialogTitle>
                        <DialogDescription>
                            Admins manage user accounts, roles, building access
                            and account status in one place.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                        <li>
                            Create accounts and manage password setup, account
                            details and activation.
                        </li>
                        <li>
                            Assign Facilities personnel to buildings and
                            restrict module access within each role.
                        </li>
                        <li>
                            Use the summary cards, search and filters to review
                            account status. View account details and change
                            history from the table.
                        </li>
                    </ul>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setAboutOpen(false)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={permissionsOpen} onOpenChange={setPermissionsOpen}>
                <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                    <DialogHeader className="shrink-0 px-6 pt-6 pr-12 pb-4">
                        <DialogTitle>Role-based permission matrix</DialogTitle>
                        <DialogDescription>
                            Review role permissions and the complete permission
                            confirmation notice.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 space-y-5 overflow-y-auto px-6 pb-6">
                        <Table
                            aria-label="Role permission matrix"
                            className="min-w-[640px]"
                        >
                            <TableHeader>
                                <TableRow className="border-0 hover:bg-transparent">
                                    <TableHead className="h-10 rounded-l-[6px] bg-secondary px-3 text-[11px] font-semibold text-primary">
                                        Capability
                                    </TableHead>
                                    <TableHead className="h-10 bg-secondary px-3 text-[11px] font-semibold text-primary">
                                        Admin
                                    </TableHead>
                                    <TableHead className="h-10 bg-secondary px-3 text-[11px] font-semibold text-primary">
                                        Energy Manager
                                    </TableHead>
                                    <TableHead className="h-10 bg-secondary px-3 text-[11px] font-semibold text-primary">
                                        Facilities
                                    </TableHead>
                                    <TableHead className="h-10 rounded-r-[6px] bg-secondary px-3 text-[11px] font-semibold text-primary">
                                        Budget / Viewer
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {matrix.map((row) => (
                                    <TableRow
                                        key={row.capability}
                                        className="border-0 hover:bg-transparent"
                                    >
                                        <TableCell className="h-11 px-3 text-[12px] text-foreground">
                                            {row.capability}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-foreground">
                                            {row.admin}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-foreground">
                                            {row.energyManager}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-foreground">
                                            {row.facilities}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-foreground">
                                            {row.budgetViewer}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <div className="rounded-[9px] bg-[#fff5e3] px-6 py-4">
                            <p className="text-[14px] font-semibold text-primary">
                                Permission matrix is proposed — pending City
                                Hall confirmation
                            </p>
                            <p className="mt-1 text-[12px] leading-4.5 text-[#52647e]">
                                This matrix reflects the technical proposal
                                (§6.2) and the Admin frame. It is enforced
                                server-side by Laravel roles and policies, never
                                by hidden frontend controls alone. Deploying
                                real user accounts requires ICT approval and a
                                Data Privacy Officer review of user data
                                handling (RA 10173) before go-live.
                            </p>
                        </div>
                    </div>
                    <DialogFooter className="shrink-0 border-t bg-card px-6 py-4">
                        <Button
                            variant="outline"
                            onClick={() => setPermissionsOpen(false)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function ModuleInfoButton({
    label,
    onClick,
}: {
    label: string;
    onClick: () => void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 rounded-full text-muted-foreground hover:text-primary"
                    aria-label={label}
                    onClick={onClick}
                >
                    <Info aria-hidden="true" className="size-4" />
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

UsersAccess.layout = {
    breadcrumbs: [
        {
            title: 'Users & Access',
            href: usersAccess(),
        },
    ],
};
