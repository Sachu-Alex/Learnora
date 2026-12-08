"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { useEffect, useState, memo } from "react";
import { signedUrl } from "@/lib/storage";
import { AlertTriangle, Info, Lightbulb, OctagonAlert } from "lucide-react";

// [!NOTE] / [!TIP] / [!WARNING] / [!DANGER] at the start of a blockquote → callout block
function remarkCallouts() {
  return (tree: any) => {
    const walk = (node: any) => {
      if (node.type === "blockquote") {
        const p = node.children?.[0]; const t = p?.children?.[0];
        const m = p?.type === "paragraph" && t?.type === "text" && /^\[!(NOTE|TIP|WARNING|DANGER)\]\s*/i.exec(t.value);
        if (m) {
          t.value = t.value.slice(m[0].length);
          node.data = { ...(node.data ?? {}), hProperties: { className: "callout", "data-kind": m[1].toLowerCase() } };
        }
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}

function Img({ src, alt }: { src?: string; alt?: string }) {
  const [url, setUrl] = useState<string | undefined>(src?.startsWith("storage://") ? undefined : src);
  useEffect(() => {
    if (!src?.startsWith("storage://")) { setUrl(src); return; }
    let live = true; signedUrl(src.slice("storage://".length)).then((u) => live && setUrl(u)).catch(() => live && setUrl(undefined));
    return () => { live = false; };
  }, [src]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={alt ?? ""} loading="lazy" /> : <span className="inline-block h-24 w-40 animate-pulse rounded bg-muted align-middle" role="img" aria-label={alt ?? "Loading image"} />;
}
const icons: Record<string, React.ReactNode> = { note: <Info className="mt-1 h-4 w-4 shrink-0 text-blue" />, tip: <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-accent" />, warning: <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warn" />, danger: <OctagonAlert className="mt-1 h-4 w-4 shrink-0 text-danger" /> };

export const Markdown = memo(function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`prose-note ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkCallouts]} rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        urlTransform={(u) => (u.startsWith("storage://") ? u : /^(https?:|mailto:|#|\/)/i.test(u) ? u : "")}
        components={{
          img: ({ src, alt }) => <Img src={typeof src === "string" ? src : undefined} alt={alt} />,
          a: ({ href, children }) => <a href={href} target={href?.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer">{children}</a>,
          blockquote: ({ node, children, ...p }: any) => {
            const kind = p["data-kind"];
            return kind ? <div className="callout" data-kind={kind}>{icons[kind]}<div className="min-w-0 flex-1 [&>*+*]:mt-2">{children}</div></div> : <blockquote>{children}</blockquote>;
          },
          table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
        }}>
        {children}
      </ReactMarkdown>
    </div>
  );
});
