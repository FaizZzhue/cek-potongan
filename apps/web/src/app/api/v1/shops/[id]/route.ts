import { handleGetOwnedShop } from "@/server/auth/service";
import { getStage2Context, getWebRuntime } from "@/server/runtime";
import { handleUpdateShop } from "@/server/stage2/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleGetOwnedShop(getWebRuntime().serviceContext, request, id);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return handleUpdateShop(await getStage2Context(), request, id);
}
