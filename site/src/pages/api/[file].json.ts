import { z } from "zod";
import { schema } from "llmcpu";
import { collection, index, demo } from "../../../puzzles/collection";
import proposals from "../../../puzzles/proposals.json";
export function getStaticPaths() {
  const files: Record<string, unknown> = { index, demo, schema: z.toJSONSchema(schema) };
  collection.forEach((p, i) => {
    files[p.id] = p;
    files["design-" + p.id] = proposals[i];
  });
  return Object.entries(files).map(([file, data]) => ({ params: { file }, props: { data } }));
}
export function GET({ props }: { props: { data: unknown } }) {
  return new Response(JSON.stringify(props.data), {
    headers: { "Content-Type": "application/json" },
  });
}
