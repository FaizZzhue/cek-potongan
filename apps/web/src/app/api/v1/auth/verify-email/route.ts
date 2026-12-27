import { handleVerifyEmail } from "@/server/auth/service";
import { getWebRuntime } from "@/server/runtime";

export async function GET(request: Request): Promise<Response> {
  return handleVerifyEmail(getWebRuntime().serviceContext, request);
}

export async function POST(request: Request): Promise<Response> {
  return handleVerifyEmail(getWebRuntime().serviceContext, request);
}
