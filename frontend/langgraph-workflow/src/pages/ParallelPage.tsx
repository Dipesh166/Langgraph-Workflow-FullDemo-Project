import { PageIntro } from "@/components/workflow/PageIntro";
import { WorkflowRunner } from "@/components/workflow/WorkflowRunner";
import { api } from "@/lib/api";
import { workflowMeta } from "@/lib/workflows";

const meta = workflowMeta("parallel");

export function ParallelPage() {
  return (
    <div>
      <PageIntro meta={meta} />
      <WorkflowRunner
        meta={meta}
        fields={[
          {
            name: "raw_text",
            label: meta.inputLabel,
            placeholder: meta.inputPlaceholder,
            kind: "textarea",
            rows: 10,
            maxLength: meta.maxLength,
            hint: "Toxicity, copyright risk and cultural sensitivity score concurrently; a reducer merges them.",
          },
        ]}
        submit={(values) => api.parallel(values.raw_text)}
      />
    </div>
  );
}
