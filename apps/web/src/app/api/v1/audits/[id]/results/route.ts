import { getStage2Context } from "@/server/runtime";
import { handleGetAuditResults } from "@/server/stage3/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleGetAuditResults(await getStage2Context(), request, id);
}
