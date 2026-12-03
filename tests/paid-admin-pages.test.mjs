import assert from "node:assert/strict";
import test, { after } from "node:test";
import nextTesting from "next/experimental/testing/server.js";
import { loadFixture } from "./helpers/fixtures.mjs";

const mocks = {
	"next/navigation": 'export function notFound() { throw new Error("Not found"); }',
	"next/server": 'export async function connection() {} export const NextResponse = { next: () => new Response(null, { headers: { "x-middleware-next": "1" } }) };',
	"@/lib/cloudflare": "export function getEnv() { return globalThis.paidAdminTestEnv; }",
	"@/lib/licenses/service": "export async function getLicenseEntitlements(env) { return { plan: env.plan }; }",
};
const fixtures = await Promise.all([
	"src/app/(admin)/paid-admin-layout.tsx",
	"src/proxy.ts",
].map((entryPoint) => loadFixture({ name: "paid-admin-pages", entryPoint, mocks })));
after(() => fixtures.forEach((fixture) => fixture.dispose()));
const [{ default: layout }, { proxy, config }] = await Promise.all(fixtures.map((fixture) => fixture.import()));

test("paid admin pages reject Community and preserve Pro and Team content", async () => {
	const children = "Admin content";
	globalThis.paidAdminTestEnv = { plan: "community" };
	try {
		const denied = await proxy();
		assert.equal(denied.status, 404);
		assert.match(denied.headers.get("Cache-Control"), /no-store/);
		await assert.rejects(layout({ children }), { message: "Not found" });
		for (const plan of ["pro", "team"]) {
			globalThis.paidAdminTestEnv.plan = plan;
			assert.equal((await proxy()).headers.get("x-middleware-next"), "1");
			assert.equal(await layout({ children }), children);
		}
	} finally {
		delete globalThis.paidAdminTestEnv;
	}
});

test("the proxy matches only the paid admin page paths", () => {
	const matches = (url) => nextTesting.unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });
	for (const url of ["/accounts", "/accounts/preview/permissions", "/branding", "/licenses"]) {
		assert.equal(matches(url), true, url);
	}
	for (const url of ["/account", "/settings/account", "/inbox", "/api/accounts", "/api/branding/icon", "/api/licenses"]) {
		assert.equal(matches(url), false, url);
	}
});
