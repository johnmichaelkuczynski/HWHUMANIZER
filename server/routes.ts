// PURE style-match rewrite endpoint (Box B required; no presets, no "humanizer")
app.post("/api/text-rewrite", async (req, res) => {
  try {
    const { inputText, styleSample, customInstructions, llmProvider = "anthropic" } = req.body;

    if (!inputText || typeof inputText !== "string" || !inputText.trim()) {
      return res.status(400).json({ error: "inputText required" });
    }
    const style = (styleSample || "").trim();
    if (!style) {
      return res.status(400).json({ error: "styleSample required (Box B)" });
    }

    // Chunk long inputs (~500 words)
    const words = inputText.trim().split(/\s+/);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += 500) chunks.push(words.slice(i, i + 500).join(" "));

    const basePrompt = [
      "TASK: Rewrite TEXT_A so the content is identical but the *style* exactly matches STYLE_B.",
      "Match cadence, average sentence length, punctuation habits, diction/register, hedges/intensifiers, and paragraphing.",
      "Do NOT summarize, explain, or add facts; keep length within ±10% of TEXT_A; preserve technical terms and citations.",
      customInstructions ? `EXTRA CONSTRAINTS: ${customInstructions}` : null,
      "",
      "STYLE_B:",
      style,
      "",
      "TEXT_A:",
      "",
      "Output ONLY the rewritten text—no headings, labels, or commentary."
    ].filter(Boolean).join("\n");

    const outputs: string[] = [];
    for (const chunk of chunks) {
      const prompt = basePrompt.replace("TEXT_A:\n", `TEXT_A:\n${chunk}\n`);
      let result: { response: string };

      switch (llmProvider) {
        case "openai":     result = await processRewriteWithOpenAI(prompt); break;
        case "deepseek":   result = await processRewriteWithDeepSeek(prompt); break;
        case "perplexity": result = await processRewriteWithPerplexity(prompt); break;
        case "anthropic":
        default:           result = await processRewriteWithAnthropic(prompt); break;
      }

      outputs.push(cleanResponse(result.response));
    }

    res.json({ success: true, outputText: outputs.join("\n\n") });
  } catch (error: any) {
    console.error("Text rewrite error:", error);
    res.status(500).json({ success: false, error: error?.message || "Failed to rewrite text" });
  }
});
