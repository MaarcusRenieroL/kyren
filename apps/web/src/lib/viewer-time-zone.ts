import { cookies } from "next/headers";

import {
  legacyTimeZoneCookie,
  safeTimeZone,
  timeZoneCookie,
} from "~/src/lib/time-zone";

/** The viewer's time zone from the cookie their browser sets, or UTC. */
export async function getViewerTimeZone() {
  const cookieStore = await cookies();
  return safeTimeZone(
    cookieStore.get(timeZoneCookie)?.value ??
      cookieStore.get(legacyTimeZoneCookie)?.value,
  );
}
