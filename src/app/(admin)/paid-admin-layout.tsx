import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEnv } from "@/lib/cloudflare";
import { getLicenseEntitlements } from "@/lib/licenses/service";

export default async function PaidAdminLayout({ children }: { children: ReactNode }) {
	await connection();
	const { plan } = await getLicenseEntitlements(getEnv());
	if (plan !== "pro" && plan !== "team") notFound();
	return children;
}
