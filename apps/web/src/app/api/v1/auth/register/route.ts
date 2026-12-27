import { handleRegister } from "@/server/auth/service";
import { getWebRuntime } from "@/server/runtime";

export async function POST(request: Request): Promise<Response> {
  return handleRegister(getWebRuntime().serviceContext, request);
}
