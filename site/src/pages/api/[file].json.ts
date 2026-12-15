import { z } from "zod";
import { schema } from "llmcpu";
import { collection, index, demo, designs } from "../../../puzzles/collection";

export function getStaticPaths() {
  const files: Record<string, unknown> = { index, demo, schema: z.toJSONSchema(schema) };
  collection.forEach((p, i) => {
    files[p.id] = p;
    files["design-" + p.id] = designs[i];
  });
  return Object.entries(files).map(([file, data]) => ({ params: { file }, props: { data } }));
}
export function GET({ props }: { props: { data: unknown } }) {
  return new Response(JSON.stringify(props.data), {
    headers: { "Content-Type": "application/json" },
  });
}
