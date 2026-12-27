import type { AuditRule } from "@cek-potongan/audit-engine";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { feeRules, type AuditRunConfigSnapshot, type Database } from "@cek-potongan/db";

export type PublishedFeeRuleRow = typeof feeRules.$inferSelect;

const FEE_TYPE_TO_KEY: Readonly<Record<string, string>> = {
  tarif_administrasi_persen: "semua",
  tarif_diskon_persen: "sku_terdaftar",
  biaya_proses_rupiah: "per_pesanan",
  biaya_layanan_program_rupiah: "per_pesanan",
};

function comparePublishedRules(a: PublishedFeeRuleRow, b: PublishedFeeRuleRow, shopCategory: string): number {
  const aSpecific = a.category === shopCategory ? 0 : 1;
  const bSpecific = b.category === shopCategory ? 0 : 1;
  if (aSpecific !== bSpecific) return aSpecific - bSpecific;

  if (a.validFrom !== b.validFrom) return b.validFrom.localeCompare(a.validFrom);
  if (a.version !== b.version) return b.version - a.version;

  const aPub = a.publishedAt?.getTime() ?? 0;
  const bPub = b.publishedAt?.getTime() ?? 0;
  if (aPub !== bPub) return bPub - aPub;

  return b.id.localeCompare(a.id);
}

export function sortPublishedRulesDeterministically(rules: readonly PublishedFeeRuleRow[], shopCategory: string): PublishedFeeRuleRow[] {
  return [...rules].sort((a, b) => comparePublishedRules(a, b, shopCategory));
}

export function isIllustrativeRulesAllowed(): boolean {
  return process.env["ALLOW_ILLUSTRATIVE_RULES"] === "true";
}

export async function loadPublishedRulesForShop(
  db: Database,
  platform: string,
  shopCategory: string,
  allowIllustrative = isIllustrativeRulesAllowed(),
): Promise<PublishedFeeRuleRow[]> {
  const categories = shopCategory === "semua" ? ["semua"] : [shopCategory, "semua"];
  const conditions = [eq(feeRules.platform, platform), inArray(feeRules.category, categories), isNotNull(feeRules.publishedAt)];
  if (!allowIllustrative) conditions.push(eq(feeRules.isIllustrative, false));

  const rows = await db.select().from(feeRules).where(and(...conditions));
  return sortPublishedRulesDeterministically(rows, shopCategory);
}

export function buildAuditRulesFromDb(
  publishedRules: readonly PublishedFeeRuleRow[],
  snapshot: AuditRunConfigSnapshot,
): { readonly auditRules: AuditRule[]; readonly validRuleIds: ReadonlySet<string> } {
  const sorted = sortPublishedRulesDeterministically(publishedRules, snapshot.category);
  const auditRules: AuditRule[] = [];
  const validRuleIds = new Set<string>();

  for (const row of sorted) {
    const nilai = row.fixedAmount !== null ? String(row.fixedAmount) : row.rate !== null ? String(Number(row.rate)) : "";
    if (nilai === "") continue;
    validRuleIds.add(row.id);
    auditRules.push({
      jenis: row.feeType,
      kunci: FEE_TYPE_TO_KEY[row.feeType] ?? "semua",
      nilai,
      berlakuMulai: row.validFrom,
      berlakuSampai: row.validTo,
      versi: row.id,
    });
  }

  for (const skuItem of snapshot.discountSkus) {
    auditRules.push({
      jenis: "sku_terdaftar_diskon",
      kunci: skuItem.sku,
      nilai: "ya",
      berlakuMulai: skuItem.activeFrom,
    });
  }

  return { auditRules, validRuleIds };
}
