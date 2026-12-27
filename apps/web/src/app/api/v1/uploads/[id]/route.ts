import { getStage2Context } from "@/server/runtime";
import { handleDeleteUpload } from "@/server/stage3/service";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleDeleteUpload(await getStage2Context(), request, id);
}
