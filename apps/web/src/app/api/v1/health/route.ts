import { handleHealthCheck } from "@/server/health";
import { getWebRuntime } from "@/server/runtime";

export async function GET(): Promise<Response> {
  return handleHealthCheck({
    async queryDb() {
      const { dbClient } = getWebRuntime();
      await dbClient.pool.query("SELECT 1");
    },
  });
}
