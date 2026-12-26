import { Icon } from "@/components/ui";
import type { Source } from "@/lib/api";

/** The sources a policy answer is based on: document title, section and file name. */
export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">Kaynaklar</p>
      <ol className="flex flex-col gap-1">
        {sources.map((source, index) => (
          <li
            key={`${source.fileName}-${source.section}-${index}`}
            className="flex items-start gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs"
          >
            <span className="font-mono text-route">[{index + 1}]</span>
            <Icon name="book" size={13} className="mt-0.5 shrink-0 text-muted" />
            <span className="min-w-0 break-words">
              <span className="font-semibold">{source.documentTitle}</span>
              <span className="text-muted"> · {source.section}</span>
              <span className="block font-mono text-[0.7rem] text-muted">{source.fileName}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
