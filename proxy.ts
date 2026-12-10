import { NextResponse, type NextRequest } from "next/server";
import { SESSION_HINT_COOKIE } from "@/lib/sessionHint";

// Signed-in users skip the landing page. See lib/sessionHint.ts: the cookie is a UX hint, not auth.
export function proxy(request: NextRequest) {
  if (request.cookies.get(SESSION_HINT_COOKIE)?.value === "1") {
    return NextResponse.redirect(new URL("/home", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
