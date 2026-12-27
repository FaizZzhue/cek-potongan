import { handleResendVerification } from "@/server/auth/service";
import { getWebRuntime } from "@/server/runtime";

export async function POST(request: Request): Promise<Response> {
  return handleResendVerification(getWebRuntime().serviceContext, request);
}
