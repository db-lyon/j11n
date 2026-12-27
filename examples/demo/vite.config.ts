import { defineConfig, type Connect } from "vite";
import { pages } from "./agent.ts";

const serve: Connect.NextHandleFunction = (req, res, next) => {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  const root = path === "/" || path === "/index.html";
  if (root) res.setHeader("Vary", "Accept, User-Agent");
  const agent =
    req.headers.accept?.includes("text/markdown") ||
    /bot|crawler|spider|chatgpt|claude|codex|perplexity|agent/i.test(
      req.headers["user-agent"] ?? "",
    );
  const name = root && agent ? "agent.md" : path.slice(1);
  if (!Object.hasOwn(pages, name)) return next();
  res.setHeader(
    "Content-Type",
    name === "llms.txt" ? "text/plain; charset=utf-8" : "text/markdown; charset=utf-8",
  );
  res.end(pages[name]);
};
export default defineConfig({
  base: "./",
  build: { outDir: "../../demo", emptyOutDir: true },
  plugins: [
    {
      name: "j11n-pages",
      configureServer(server) {
        server.middlewares.use(serve);
      },
      configurePreviewServer(server) {
        server.middlewares.use(serve);
      },
      transformIndexHtml(html) {
        return html.replace(
          "<!--agent-->",
          pages["agent.md"]!.replaceAll("&", "&amp;").replaceAll("<", "&lt;"),
        );
      },
      generateBundle() {
        for (const [fileName, source] of Object.entries(pages))
          this.emitFile({ type: "asset", fileName, source });
      },
    },
  ],
});
