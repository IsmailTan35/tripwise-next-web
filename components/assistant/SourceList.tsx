import { Icon } from "@/components/ui";
import type { Source } from "@/lib/api";

/** RAG cevabının dayandığı kaynaklar: belge başlığı ve bölüm. */
export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">Kaynaklar</p>
      <ol className="flex flex-col gap-1">
        {sources.map((source, index) => (
          <li
            key={`${source.documentTitle}-${source.section}`}
            className="flex items-start gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs"
          >
            <span className="font-mono text-route">[{index + 1}]</span>
            <Icon name="book" size={13} className="mt-0.5 shrink-0 text-muted" />
            <span className="min-w-0">
              <span className="font-semibold">{source.documentTitle}</span>
              <span className="text-muted"> · {source.section}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
