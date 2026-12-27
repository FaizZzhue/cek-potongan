import { handleMe } from "@/server/auth/service";
import { getWebRuntime } from "@/server/runtime";

export async function GET(request: Request): Promise<Response> {
  return handleMe(getWebRuntime().serviceContext, request);
}
