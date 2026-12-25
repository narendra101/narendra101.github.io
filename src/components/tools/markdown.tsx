import type { ReactNode } from "react";

function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (/^(https?:|mailto:)/i.test(href)) return href;
  if (href.startsWith("#") || href.startsWith("/")) return href;
  return null;
}

function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let buffer = "";
  let i = 0;
  let count = 0;
  const flush = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = "";
    }
  };
  const nextKey = () => `${key}-${count++}`;
  while (i < text.length) {
    const rest = text.slice(i);
    const code = rest.match(/^`([^`]+)`/);
    if (code) {
      flush();
      nodes.push(<code key={nextKey()} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-orange-100">{code[1]}</code>);
      i += code[0].length;
      continue;
    }
    const bold = rest.match(/^(\*\*|__)(.+?)\1/);
    if (bold) {
      flush();
      nodes.push(<strong key={nextKey()} className="font-semibold text-white">{inline(bold[2], nextKey())}</strong>);
      i += bold[0].length;
      continue;
    }
    const italic = rest.match(/^(\*|_)([^*_\n]+)\1/);
    if (italic) {
      flush();
      nodes.push(<em key={nextKey()}>{inline(italic[2], nextKey())}</em>);
      i += italic[0].length;
      continue;
    }
    const link = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
    if (link) {
      flush();
      const href = safeHref(link[2]);
      nodes.push(
        href
          ? <a key={nextKey()} href={href} target="_blank" rel="noreferrer noopener" className="text-orange-200 underline decoration-orange-200/40 underline-offset-2 hover:text-orange-100">{inline(link[1], nextKey())}</a>
          : <span key={nextKey()}>{link[1]}</span>,
      );
      i += link[0].length;
      continue;
    }
    buffer += text[i];
    i++;
  }
  flush();
  return nodes;
}

const BLOCK_START = /^(#{1,6}\s|```|\s*>|\s*([-*+]|\d+\.)\s+|(-{3,}|\*{3,}|_{3,})\s*$)/;

function renderBlocks(source: string): ReactNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  const nextKey = () => `block-${key++}`;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre key={nextKey()} className="overflow-auto rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs leading-relaxed text-white/85">
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const content = inline(heading[2], nextKey());
      if (level === 1) blocks.push(<h1 key={nextKey()} className="mt-2 text-3xl font-bold tracking-tight text-white">{content}</h1>);
      else if (level === 2) blocks.push(<h2 key={nextKey()} className="mt-2 text-2xl font-semibold tracking-tight text-white">{content}</h2>);
      else blocks.push(<h3 key={nextKey()} className="mt-1 text-lg font-semibold text-white/90">{content}</h3>);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr key={nextKey()} className="my-2 border-white/10" />);
      i++;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push(<blockquote key={nextKey()} className="border-l-2 border-orange-300/60 pl-4 italic text-white/65">{inline(quote.join(" "), nextKey())}</blockquote>);
      continue;
    }

    const listStart = line.match(/^\s*([-*+]|\d+\.)\s+/);
    if (listStart) {
      const ordered = /\d+\./.test(listStart[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const item = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
        if (!item) break;
        if (/\d+\./.test(item[1]) !== ordered) break;
        items.push(item[2]);
        i++;
      }
      const children = items.map((item, index) => <li key={index} className="text-white/75">{inline(item, nextKey())}</li>);
      blocks.push(
        ordered
          ? <ol key={nextKey()} className="list-decimal space-y-1 pl-6">{children}</ol>
          : <ul key={nextKey()} className="list-disc space-y-1 pl-6">{children}</ul>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) {
      paragraph.push(lines[i].trim());
      i++;
    }
    if (paragraph.length === 0) {
      i++;
      continue;
    }
    blocks.push(<p key={nextKey()} className="leading-relaxed text-white/75">{inline(paragraph.join(" "), nextKey())}</p>);
  }
  return blocks;
}

export function MarkdownPreview({ source }: { source: string }) {
  const blocks = renderBlocks(source);
  if (blocks.length === 0) return <span className="text-white/25">The preview appears here as you type.</span>;
  return <div className="space-y-3">{blocks}</div>;
}
