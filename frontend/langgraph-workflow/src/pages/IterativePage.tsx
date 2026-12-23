import { PageIntro } from "@/components/workflow/PageIntro";
import { WorkflowRunner } from "@/components/workflow/WorkflowRunner";
import { api } from "@/lib/api";
import { workflowMeta } from "@/lib/workflows";

const meta = workflowMeta("iterative");

export function IterativePage() {
  return (
    <div>
      <PageIntro meta={meta} />
      <WorkflowRunner
        meta={meta}
        fields={[
          {
            name: "topic",
            label: meta.inputLabel,
            placeholder: meta.inputPlaceholder,
            kind: "input",
            maxLength: meta.maxLength,
            hint: "Runs fully automatic: writer → reviewer → rewrite, up to 3 attempts, no human input needed.",
          },
        ]}
        submit={(values) => api.iterative(values.topic)}
      />
    </div>
  );
}
