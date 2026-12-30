import app from "./.open-next/worker.js";
export * from "./.open-next/worker.js";

const modelRoutes = new Set([
  "/api/analyze-content",
  "/api/analyze-job-description",
  "/api/generate",
  "/api/optimize",
  "/api/parse-resume",
  "/api/tailor-resume",
  "/api/upload"
]);

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, "");
    if (request.method !== "OPTIONS" && modelRoutes.has(path)) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      try {
        const client = await env.AI_LIMIT.limit({ key: ip });
        if (!client.success || !(await env.AI_TOTAL.limit({ key: "all" })).success) {
          return Response.json({ error: "Try again in a minute." }, {
            status: 429,
            headers: { "Retry-After": "60", "Cache-Control": "no-store" },
          });
        }
      } catch {
        return Response.json({ error: "Temporarily unavailable." }, { status: 503 });
      }
    }
    return app.fetch(request, env, ctx);
  },
};
