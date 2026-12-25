import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tools } from "../src/components/tools/toolRegistry";

const output = "dist";
const origin = "https://narendra101.github.io";
const template = await readFile(join(output, "index.html"), "utf8");
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char] ?? char);

const routes = [
  { path: "tools", title: "Browser Tools", description: "Explore drawing, text, image and developer tools." },
  ...tools.filter((tool) => tool.status === "live" && tool.href).map((tool) => ({
    path: `tools/${tool.id}`, title: tool.name, description: tool.description,
  })),
];

for (const route of routes) {
  const url = `${origin}/${route.path}/`;
  const html = template
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(route.title)} | Narendra Anyam</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${escapeHtml(route.description)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`);
  const directory = join(output, route.path);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "index.html"), html);
}
