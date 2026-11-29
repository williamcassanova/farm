import { NextRequest, NextResponse } from "next/server";
import { serverClient } from "../../../lib/server";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const kind =
    request.nextUrl.searchParams.get("mode") === "reset" ? "reset" : null;
  if (code) {
    const client = await serverClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(kind ? "/?reset=1" : "/", request.url),
      );
  }
  return NextResponse.redirect(new URL("/?authError=1", request.url));
}
