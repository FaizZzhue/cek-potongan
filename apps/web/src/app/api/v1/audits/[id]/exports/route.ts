import { getStage2Context } from "@/server/runtime";
import { handleExportAudit } from "@/server/stage3/service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleExportAudit(await getStage2Context(), request, id);
}
