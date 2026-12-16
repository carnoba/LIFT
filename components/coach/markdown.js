"use client";

import ReactMarkdown from "react-markdown";

const components = {
  h1: (props) => <h1 className="font-display text-xl text-ink mt-3 mb-2 first:mt-0" {...props} />,
  h2: (props) => <h2 className="font-display text-lg text-ink mt-3 mb-2 first:mt-0" {...props} />,
  h3: (props) => <h3 className="font-mono text-sm uppercase tracking-[0.06em] text-bronze mt-3 mb-1.5 first:mt-0" {...props} />,
  h4: (props) => <h4 className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mt-2 mb-1" {...props} />,
  p: (props) => <p className="mb-2 last:mb-0 leading-relaxed" {...props} />,
  ul: (props) => <ul className="list-disc pl-5 mb-2 space-y-1" {...props} />,
  ol: (props) => <ol className="list-decimal pl-5 mb-2 space-y-1" {...props} />,
  li: (props) => <li className="leading-relaxed pl-0.5" {...props} />,
  strong: (props) => <strong className="font-semibold text-ink" {...props} />,
  em: (props) => <em className="italic" {...props} />,
  code: (props) => <code className="font-mono text-sm bg-black/[0.06] px-1 py-0.5 rounded" {...props} />,
  pre: (props) => <pre className="font-mono text-sm bg-black/[0.04] border border-line rounded-lg p-3 overflow-x-auto mb-2" {...props} />,
  a: (props) => <a className="underline underline-offset-2 text-forest" target="_blank" rel="noreferrer" {...props} />,
  hr: () => <hr className="border-line my-3" />,
  blockquote: (props) => <blockquote className="border-l-2 border-bronze/40 pl-3 text-ink-soft mb-2" {...props} />,
};

export default function Markdown({ children }) {
  return <ReactMarkdown components={components}>{children}</ReactMarkdown>;
}
