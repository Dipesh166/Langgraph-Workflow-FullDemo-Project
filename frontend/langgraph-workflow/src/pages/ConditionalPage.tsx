import { PageIntro } from "@/components/workflow/PageIntro";
import { WorkflowRunner } from "@/components/workflow/WorkflowRunner";
import { api } from "@/lib/api";
import { workflowMeta } from "@/lib/workflows";

const meta = workflowMeta("conditional");

const PROGRAMMES = ["BCA", "BBA", "B.Com (H)"];

export function ConditionalPage() {
  return (
    <div>
      <PageIntro meta={meta} />
      <WorkflowRunner
        meta={meta}
        fields={[
          {
            name: "query",
            label: meta.inputLabel,
            placeholder: meta.inputPlaceholder,
            kind: "textarea",
            rows: 4,
            maxLength: meta.maxLength,
            hint: "Router picks: academic_rag / fee_rag → FAISS over the college PDFs, general → direct answer.",
          },
          {
            name: "programme",
            label: "Programme",
            placeholder: "e.g. BCA",
            kind: "input",
            maxLength: 100,
            hint: "Any non-empty value — used to steer the answer context.",
          },
        ]}
        beforeSubmit={({ setValue }) => (
          <div className="space-y-1.5">
            <p className="text-[11px] text-white/35">Quick fill:</p>
            <div className="flex flex-wrap gap-1.5">
              {PROGRAMMES.map((programme) => (
                <button
                  key={programme}
                  type="button"
                  onClick={() => setValue("programme", programme)}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/60 transition hover:border-indigo-400/40 hover:bg-indigo-400/10 hover:text-indigo-200"
                >
                  {programme}
                </button>
              ))}
            </div>
          </div>
        )}
        submit={(values) => api.conditional(values.query, values.programme)}
      />
    </div>
  );
}
