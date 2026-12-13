export type MonthlyPeriod = {
    month: string;
    state: string;
    reason: string;
    available: boolean;
    verifiedRecords: number;
};

export type ReportSection = {
    id: string;
    title: string;
    description: string;
    columns: string[];
    rows: (string | number | null)[][];
};

export type MonthlyReport = {
    building: { id: number; code: string; name: string };
    month: string;
    generatedAt: string;
    period: MonthlyPeriod;
    canViewCost: boolean;
    analytics: {
        kwh: number;
        billedDemandKw: number | null;
        costPhp?: number | null;
    } | null;
    forecast: {
        predictionKwh: number | null;
        sourceCurrent: boolean;
        targetMonth: string;
    } | null;
    sections: ReportSection[];
    issues: { kind: string; message: string }[];
};
