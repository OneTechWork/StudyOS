import { cookies } from "next/headers";
import {
  STUDYOS_TIMEZONE_COOKIE,
  resolveSafeTimeZone,
} from "@/lib/date-utils";

export async function getServerRequestTimeZone(
  fallback?: string | null,
): Promise<string> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(STUDYOS_TIMEZONE_COOKIE)?.value;
    if (raw) {
      const decoded = decodeURIComponent(raw);
      return resolveSafeTimeZone(decoded);
    }
  } catch {
    // Fallback if called outside request cookie context
  }
  return resolveSafeTimeZone(fallback);
}
