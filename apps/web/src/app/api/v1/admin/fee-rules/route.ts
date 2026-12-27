import { handleAdminCreateFeeRule } from "@/server/auth/service";
import { getStage2Context, getWebRuntime } from "@/server/runtime";
import { handleAdminListFeeRules } from "@/server/stage3/service";

export async function GET(request: Request): Promise<Response> {
  return handleAdminListFeeRules(await getStage2Context(), request);
}

export async function POST(request: Request): Promise<Response> {
  return handleAdminCreateFeeRule(getWebRuntime().serviceContext, request);
}
