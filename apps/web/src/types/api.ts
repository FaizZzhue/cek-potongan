export interface ApiErrorBody {
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly message?: string;
}

export interface ApiResult<T> {
  readonly ok: boolean;
  readonly status: number;
  readonly data?: T;
  readonly errorMessage?: string;
}

export interface HealthResponse {
  readonly status: string;
  readonly db: string;
  readonly illustrativeMode: boolean;
}

export interface ShopSummary {
  readonly id: string;
  readonly platform: string;
  readonly category: string;
}

export interface DiscountSkuInput {
  readonly sku: string;
  readonly activeFrom: string;
}

export interface ShopProfileResponse {
  readonly shop: ShopSummary | null;
  readonly discountSkus: readonly DiscountSkuInput[];
}

export interface UploadSummary {
  readonly id: string;
  readonly fileName: string | null;
  readonly status: string;
  readonly createdAt: string;
  readonly latestAuditId: string | null;
  readonly latestAuditStatus: string | null;
}

export interface MappingMetadata {
  readonly fileName: string;
  readonly missingFields: readonly string[];
  readonly detectedHeaders: readonly string[];
  readonly suggestedMapping: Record<string, string>;
}

export interface CheckSummary {
  readonly checkType: string;
  readonly sesuai: number;
  readonly selisih: number;
  readonly tidakDapatDipastikan: number;
  readonly totalDiff: number;
  readonly meaning: string;
}

export interface AuditResultItem {
  readonly id: string;
  readonly orderNo: string;
  readonly sku: string | null;
  readonly checkType: string;
  readonly status: string;
  readonly reason: string;
  readonly actual: number | null;
  readonly expected: number | null;
  readonly diff: number | null;
  readonly ruleVersion: number | null;
  readonly ruleSourceUrl: string | null;
  readonly isIllustrative: boolean;
}

export interface AuditResultsResponse {
  readonly status: string;
  readonly hasIllustrativeRules: boolean;
  readonly warnings: {
    readonly duplicateOrderNumbers: readonly string[];
    readonly unknownFeeColumns: readonly string[];
  };
  readonly summary: {
    readonly totalRows: number;
    readonly sesuai: number;
    readonly selisih: number;
    readonly tidakDapatDipastikan: number;
    readonly byCheckType: readonly CheckSummary[];
  };
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly totalFiltered: number;
  };
  readonly items: readonly AuditResultItem[];
}

export interface FeeRuleItem {
  readonly id: string;
  readonly platform: string;
  readonly feeType: string;
  readonly category: string;
  readonly rate: string | null;
  readonly fixedAmount: number | null;
  readonly validFrom: string;
  readonly version: number;
  readonly sourceUrl: string;
  readonly isIllustrative: boolean;
  readonly publishedAt: string | null;
}
