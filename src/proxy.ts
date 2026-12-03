import { NextResponse } from "next/server";
import { getEnv } from "@/lib/cloudflare";
import { getLicenseEntitlements } from "@/lib/licenses/service";

export const config = {
	matcher: ["/accounts/:path*", "/branding/:path*", "/licenses/:path*"],
};

export async function proxy() {
	const { plan } = await getLicenseEntitlements(getEnv());
	if (plan === "community") {
		// Answer before Next.js streams the layout and commits a 200 status.
		return new Response("Not Found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
	}
	return NextResponse.next();
}
