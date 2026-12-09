export type MonthlyRecordRow = {
    id: number;
    month: string;
    kwh: string;
    billedDemandKw: string | null;
    costPhp: string | null;
    powerFactor: string | null;
    notes: string | null;
    verificationStatus: 'draft' | 'verified' | 'rejected';
    meterLabel: string;
    version: number;
    canVerify: boolean;
    canCorrect: boolean;
    canReject: boolean;
    canRemove: boolean;
};

export type DataManagementData = {
    buildings: {
        id: number;
        code: string;
        name: string;
        meters: { id: number; label: string }[];
    }[];
    selectedBuildingCode: string | null;
    latestVerifiedPeriod: string | null;
    filters: { search: string; year: string; status: string };
    years: string[];
    records: {
        data: MonthlyRecordRow[];
        prev_page_url: string | null;
        next_page_url: string | null;
        total: number;
        from: number | null;
        to: number | null;
        current_page: number;
        last_page: number;
    };
    intakeResult: { importedCount: number; warnings: string[] } | null;
    demoRequested: boolean;
};
