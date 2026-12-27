import { getStage2Context } from "@/server/runtime";
import { handleTriggerReaudit } from "@/server/stage2/service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleTriggerReaudit(await getStage2Context(), request, id);
}
