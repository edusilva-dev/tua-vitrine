import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/server/env";
import { buildRobots } from "@/lib/server/robots";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return buildRobots(process.env, getEnv().APP_URL);
}
