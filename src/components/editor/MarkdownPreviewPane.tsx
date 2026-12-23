import React, { useMemo } from 'react';
import { marked } from 'marked';

interface Props {
  content: string;
}

export const MarkdownPreviewPane: React.FC<Props> = ({ content }) => {
  const html = useMemo(() => {
    try {
      return marked.parse(content || '', { async: false }) as string;
    } catch {
      return '<p>Failed to render markdown.</p>';
    }
  }, [content]);

  return (
    <div className="w-full h-full overflow-y-auto bg-[#121215] px-8 py-6">
      <article
        className="ns-markdown max-w-3xl mx-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
};
