import { getStage2Context } from "@/server/runtime";
import { handleDeleteAccount } from "@/server/stage3/service";

export async function DELETE(request: Request): Promise<Response> {
  return handleDeleteAccount(await getStage2Context(), request);
}
