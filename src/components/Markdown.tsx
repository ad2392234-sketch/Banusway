import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders model or teacher Markdown. Raw HTML is not rendered (safe by default). */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-answer text-[15px] leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
