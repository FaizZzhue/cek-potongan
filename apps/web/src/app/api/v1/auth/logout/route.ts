import { handleLogout } from "@/server/auth/service";
import { getWebRuntime } from "@/server/runtime";

export async function POST(request: Request): Promise<Response> {
  return handleLogout(getWebRuntime().serviceContext, request);
}
