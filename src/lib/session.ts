import { headers } from "next/headers";
import { isDatabaseConfigured } from "@/db";
import { getAuth } from "@/lib/auth";

export async function getServerSession() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  try {
    const reqHeaders = await headers();
    return await getAuth().api.getSession({
      headers: reqHeaders,
    });
  } catch {
    return null;
  }
}
