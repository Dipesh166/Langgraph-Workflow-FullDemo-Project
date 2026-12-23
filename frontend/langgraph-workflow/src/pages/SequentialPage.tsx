import { PageIntro } from "@/components/workflow/PageIntro";
import { WorkflowRunner } from "@/components/workflow/WorkflowRunner";
import { api } from "@/lib/api";
import { workflowMeta } from "@/lib/workflows";

const meta = workflowMeta("sequential");

export function SequentialPage() {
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
            hint: "Node 1 polishes the text, node 2 rewrites it as a narration script.",
          },
        ]}
        submit={(values) => api.sequential(values.raw_text)}
      />
    </div>
  );
}
