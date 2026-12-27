import { handleCreateShop, handleGetMyShop } from "@/server/stage2/service";
import { getStage2Context } from "@/server/runtime";

export async function GET(request: Request): Promise<Response> {
  return handleGetMyShop(await getStage2Context(), request);
}

export async function POST(request: Request): Promise<Response> {
  return handleCreateShop(await getStage2Context(), request);
}
