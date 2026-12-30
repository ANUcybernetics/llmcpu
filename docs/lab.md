# How the lab runs a program

1. In step zero of a free reading, the model gets the first 64 bytes of memory
   and designs a language for them. Its JSON reply names the language, defines
   instructions and how their bytes determine their effects, explains registers
   and memory, and works through the first instruction. The design appears on
   the page and in the prompt on every step. A `revise` op changes one part of
   the design and the trace shows the change.
2. The prompt contains the selected machine state, 64 bytes from the PC in the
   free reading, the model's own recent trace, its language and its scratchpad
   note. By default the prompt gives no instruction definitions. The reading
   control also allows RISC-V with raw words, a manual or each instruction
   decoded for the model.
3. The model replies with a one-sentence comment and a list of ops in JSON that
   follows the schema.
4. Ops are applied in order. Ops that return information (such as `peek` and
   `load`) pause the list and the model is asked again with the results.
   `set_pc` commits the instruction.
5. In the free reading, the runner requires the model to change the PC and do
   something else during each instruction. The trace reports what was read,
   printed, drawn and written, flags an instruction whose bytes were read before
   with a different effect, and counts the bytes of the program the model has
   rewritten. With a RISC-V program and the silicon comparison on, the reference
   interpreter executes one instruction per model step. The comparison covers
   every register, byte and pixel.
