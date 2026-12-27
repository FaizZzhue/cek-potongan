import { getStage2Context } from "@/server/runtime";
import { handleListShopUploads, handleUploadReport } from "@/server/stage2/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleListShopUploads(await getStage2Context(), request, id);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleUploadReport(await getStage2Context(), request, id);
}
