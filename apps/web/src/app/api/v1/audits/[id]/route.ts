import { getStage2Context } from "@/server/runtime";
import { handleGetAuditRun } from "@/server/stage2/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleGetAuditRun(await getStage2Context(), request, id);
}
