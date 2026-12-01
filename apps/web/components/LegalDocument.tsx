import { DocSection } from "@/components/DocSection";
import { SubpageHeader } from "@/components/SubpageHeader";
import { getLegalDoc, type LegalSlug } from "@/lib/legal";

/** Renders a legal page from content/legal/<doc>.md (trusted first-party content). */
export function LegalDocument({ doc }: { doc: LegalSlug }) {
  const { title, subtitle, sections } = getLegalDoc(doc);
  return (
    <div className="relative min-h-full bg-canvas">
      <SubpageHeader
        backHref="/profile"
        backLabel="Back to profile"
        title={title}
        subtitle={subtitle}
      />
      <div className="flex flex-col gap-3 px-gutter pt-2 pb-8">
        {sections.map((s) => (
          <DocSection key={s.title} title={s.title}>
            <div
              className="flex flex-col gap-2"
              dangerouslySetInnerHTML={{ __html: s.html }}
            />
          </DocSection>
        ))}
      </div>
    </div>
  );
}
