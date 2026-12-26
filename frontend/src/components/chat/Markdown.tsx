import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed font-sans text-ink text-[14px]">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  em: ({ children }) => <em className="italic text-ink/80">{children}</em>,
  ul: ({ children }) => (
    <ul className="mb-3 list-disc space-y-1.5 pl-5 last:mb-0 text-ink text-[14px]">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1.5 pl-5 last:mb-0 text-ink text-[14px]">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  h1: ({ children }) => (
    <h3 className="mb-2 mt-4 font-display text-lg font-normal text-ink first:mt-0 tracking-tight">{children}</h3>
  ),
  h2: ({ children }) => (
    <h4 className="mb-2 mt-3 font-display text-base font-medium text-ink first:mt-0 tracking-tight">{children}</h4>
  ),
  h3: ({ children }) => (
    <h4 className="mb-2 mt-3 font-mono text-xs font-semibold uppercase tracking-wider text-ink/80 first:mt-0 flex items-center gap-1.5">{children}</h4>
  ),
  code: ({ children }) => (
    <code className="inline-block max-w-full break-words rounded-md border border-teal-deep/15 bg-teal-deep/10 px-1.5 py-0.5 font-mono text-[12px] text-teal-deep">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-xl border border-hairline bg-black/40 p-4 font-mono text-xs leading-relaxed text-ink [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-ink">{children}</pre>
  ),
  hr: () => <hr className="my-4 border-hairline" />,
  table: ({ children }) => (
    <div className="my-4 w-full max-w-full overflow-x-auto rounded-xl border border-hairline bg-surface-card/70 shadow-xs">
      <table className="w-full text-left text-xs border-collapse font-sans">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-white/5 border-b border-hairline">{children}</thead>,
  th: ({ children }) => (
    <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink/80 whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-t border-hairline px-3.5 py-2.5 align-top text-ink break-words">{children}</td>
  ),
  blockquote: ({ children }) => (
    <div className="my-3 rounded-xl border-l-2 border-teal-deep bg-teal-deep/5 p-4 text-ink">
      {children}
    </div>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-teal-deep underline decoration-teal-deep/40 underline-offset-2 hover:decoration-teal-deep">
      {children}
    </a>
  ),
};

export function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {content}
    </ReactMarkdown>
  );
}

