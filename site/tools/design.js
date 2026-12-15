// Evaluate in the lab after loading a WebLLM backend. Capture window.designs as JSON.
const choose = (...values) => ({ type: "string", enum: values });
window.designs = [];
window.designBatch = async (seeds) => {
  for (const [seed, constraint, a, b, print, left, right] of seeds) {
    const prompt = `Invent a tiny byte computer inspired by the text "${seed}". The host supplies A and B (8-bit), byte PC, load A immediate (10 xx), print A (40), halt (ff). Choose a coherent set of three extra instructions from the schema plus starting values. n is the opcode low nibble (0..15), xx an immediate. + - ^ mean wrapping add, subtract, XOR. Effects read the old state simultaneously. out emits a byte. repeat prints A n+1 times. jump loops to xx if B is nonzero. Optimise for interesting short programs that print patterns. ${constraint}`;
    const options = {
      temperature: 0.85,
      maxTokens: 180,
      jsonSchema: {
        type: "object",
        properties: {
          initial: choose(...a.split(",")),
          second: choose(...b.split(",")),
          "2n": choose(...left.split("|")),
          "3n": choose(...right.split("|")),
          50: choose(...print.split("|")),
        },
        required: ["initial", "second", "2n", "3n", "50"],
        additionalProperties: false,
      },
    };
    const result = await window.llmcpu.backend.complete(
      [{ role: "user", content: prompt }],
      options,
    );
    window.designs.push({
      model: window.llmcpu.backend.id,
      thinking: window.llmcpu.backend.thinking,
      prompt,
      options,
      raw: result.text,
    });
  }
};
