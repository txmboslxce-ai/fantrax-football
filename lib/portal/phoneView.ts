import { headers } from "next/headers";
import { userAgent } from "next/server";

// Pages with a lighter phone layout serve it to phones only (by user agent,
// so tablets and desktops always get the existing page). Adding ?view=full
// to the URL shows the full page on a phone too.
export async function wantsPhoneView(view: string | string[] | undefined): Promise<boolean> {
  const requested = Array.isArray(view) ? view[0] : view;
  if (requested === "full") return false;
  const { device } = userAgent({ headers: await headers() });
  return device.type === "mobile";
}

export function fullViewHref(path: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}view=full`;
}
