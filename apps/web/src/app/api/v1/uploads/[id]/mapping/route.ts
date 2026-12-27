import { getStage2Context } from "@/server/runtime";
import { handleGetManualMapping, handleSaveManualMapping } from "@/server/stage2/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleGetManualMapping(await getStage2Context(), request, id);
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleSaveManualMapping(await getStage2Context(), request, id);
}
