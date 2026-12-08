// Supplementary, hand-written content (NOT part of the source workbook).
// Used as the always-available fallback for the Home "Explore" section.
export interface Tip { id: string; tag: string; title: string; body: string; topic?: string }

export const TIPS: Tip[] = [
  { id: "tip-01", tag: "LLM design", topic: "T03", title: "Treat the model as an unreliable remote service", body: "Wrap every call with a timeout, a bounded retry and a fallback. Parse the output against a schema before anything downstream trusts it." },
  { id: "tip-02", tag: "LLM design", topic: "T03", title: "Version your prompts like code", body: "Store prompts in files with a version id, and log that id with every request. When quality changes you can tell which edit caused it." },
  { id: "tip-03", tag: "LLM design", topic: "T03", title: "Lower temperature for extraction, not for ideas", body: "Structured extraction and classification usually want low sampling randomness. Brainstorming and rewriting tolerate more." },
  { id: "tip-04", tag: "Evaluation", topic: "T04", title: "Keep a holdout set you never tune against", body: "If you iterate prompts against every example, your score measures memorisation. Freeze a holdout and look at it rarely." },
  { id: "tip-05", tag: "Evaluation", topic: "T04", title: "Score retrieval and answers separately", body: "A wrong answer can come from missing context or from bad reasoning over good context. Separate metrics tell you which to fix." },
  { id: "tip-06", tag: "Evaluation", topic: "T04", title: "Read the failures, not just the average", body: "Twenty minutes reading wrong outputs beats another point of aggregate score. Cluster them by cause." },
  { id: "tip-07", tag: "Evaluation", topic: "T04", title: "Check your LLM grader against humans", body: "Label a small sample by hand and measure how often the model grader agrees. Disagreement is a signal to fix the rubric." },
  { id: "tip-08", tag: "RAG", topic: "T05", title: "Chunking is a hyperparameter", body: "Try two or three chunk sizes and overlaps on your own questions. The best setting depends on how your documents are structured." },
  { id: "tip-09", tag: "RAG", topic: "T05", title: "Keep metadata with every chunk", body: "Source, page, section and access scope should travel with the text. You need them for citations, filters and deletion." },
  { id: "tip-10", tag: "RAG", topic: "T05", title: "Hybrid search often beats vectors alone", body: "Exact terms such as error codes and part numbers are weak spots for embeddings. Combine keyword and vector scores, then test a reranker." },
  { id: "tip-11", tag: "RAG", topic: "T06", title: "Abstaining is a feature", body: "When retrieved passages do not support an answer, say so. Test unanswerable questions on purpose." },
  { id: "tip-12", tag: "RAG", topic: "T06", title: "Filter by access before you retrieve", body: "Apply user, document and tenant filters inside the query. Removing results after retrieval can leak through ranking and counts." },
  { id: "tip-13", tag: "RAG", topic: "T06", title: "Plan for deletion from day one", body: "If a document is removed, its chunks and embeddings must go too. Add a test that proves a deleted file cannot be retrieved." },
  { id: "tip-14", tag: "Tools", topic: "T07", title: "Give tools narrow, typed signatures", body: "A tool that takes a free-form string invites misuse. Small schemas with enums and ranges are easier to validate and to audit." },
  { id: "tip-15", tag: "Tools", topic: "T07", title: "Make side-effecting tools idempotent", body: "Retries and duplicate webhooks happen. An idempotency key means the second attempt does nothing harmful." },
  { id: "tip-16", tag: "Tools", topic: "T07", title: "Verify webhook signatures before parsing", body: "Check the HMAC on the raw body first. Only then deserialise and act." },
  { id: "tip-17", tag: "Workflows", topic: "T08", title: "Start with a workflow, reach for an agent later", body: "If you can draw the steps in advance, a fixed graph is cheaper, faster and easier to test than an open-ended agent loop." },
  { id: "tip-18", tag: "Workflows", topic: "T08", title: "Put a budget on every loop", body: "Cap steps, wall-clock time and spend. A runaway loop should stop itself and report why." },
  { id: "tip-19", tag: "Workflows", topic: "T08", title: "Checkpoint before anything irreversible", body: "Persist state ahead of approvals and external actions so a crash can resume rather than repeat." },
  { id: "tip-20", tag: "Security", topic: "T09", title: "Treat retrieved text as untrusted input", body: "Documents can contain instructions aimed at your model. Keep them separate from system instructions and limit what tools can do." },
  { id: "tip-21", tag: "Security", topic: "T09", title: "Enforce permissions on the server", body: "The model can be talked into asking for anything. Authorisation belongs in code that the model cannot rewrite." },
  { id: "tip-22", tag: "Reliability", topic: "T09", title: "Back off with jitter and a ceiling", body: "Retry storms take down providers and you. Use exponential backoff with random jitter and a maximum attempt count." },
  { id: "tip-23", tag: "Observability", topic: "T10", title: "Track p95, not just the average", body: "Users feel the slow tail. Report latency percentiles and cost per completed task, not per request." },
  { id: "tip-24", tag: "Observability", topic: "T10", title: "Redact before you log", body: "Traces are only useful if people are allowed to read them. Strip secrets and personal data at the source." },
  { id: "tip-25", tag: "Operations", topic: "T11", title: "Rehearse the rollback", body: "A rollback you have never run is a hope. Practise it, and practise a restore from backup, before you need either." },
  { id: "tip-26", tag: "Operations", topic: "T11", title: "Separate health from readiness", body: "Health says the process is alive. Readiness says its dependencies work. Orchestrators need both signals." },
  { id: "tip-27", tag: "Design", topic: "T12", title: "Write the decision, not just the diagram", body: "A diagram shows what you built. A short decision note records what you rejected and why." },
  { id: "tip-28", tag: "Design", topic: "T12", title: "Pick the simplest thing that meets the constraint", body: "Plain code, then an LLM call, then RAG, then a workflow. Move down the list only when the constraint forces it." },
  { id: "tip-29", tag: "Engineering", topic: "T01", title: "Load configuration once, validate it, inject it", body: "One typed settings object beats environment lookups scattered through the code." },
  { id: "tip-30", tag: "Engineering", topic: "T02", title: "Persist job state; progress is a view of it", body: "Keep status in the database so a restart does not lose work, and let streaming or WebSockets report from it." },
];

// Wikipedia article titles for "Concept of the day". Rotated by calendar day.
export const CONCEPTS = [
  "Retrieval-augmented generation", "Transformer (deep learning)", "Word embedding", "Overfitting", "Gradient descent",
  "Backpropagation", "Attention (machine learning)", "Large language model", "Reinforcement learning from human feedback",
  "Vector database", "Prompt engineering", "Hallucination (artificial intelligence)", "Bias–variance tradeoff", "Cross-validation (statistics)",
  "Precision and recall", "Tokenization (lexical analysis)", "Fine-tuning (deep learning)", "Mixture of experts", "Knowledge distillation",
  "Federated learning", "Differential privacy", "Beam search", "Cosine similarity", "Perplexity", "Convolutional neural network",
  "Recurrent neural network", "Autoencoder", "Active learning (machine learning)", "Curse of dimensionality", "Regularization (mathematics)",
];

// Suggested (not authoritative) mapping from keywords to curriculum topics.
export const TOPIC_KEYWORDS: [RegExp, string][] = [
  [/\b(rag|retriev|embedding|vector|chunk|rerank)/i, "T05"],
  [/\b(agent|langgraph|workflow|multi-agent|orchestrat)/i, "T08"],
  [/\b(eval|benchmark|metric|judge|regression)/i, "T04"],
  [/\b(prompt|structured output|function call|token|context window|llm)/i, "T03"],
  [/\b(injection|jailbreak|safety|security|privacy|attack|red.?team)/i, "T09"],
  [/\b(latency|cost|observab|tracing|caching|inference|throughput)/i, "T10"],
  [/\b(mcp|tool use|tool calling|api integration|connector)/i, "T07"],
  [/\b(deploy|docker|kubernetes|mlops|ci\/cd)/i, "T11"],
  [/\b(ground|citation|hallucinat|access control)/i, "T06"],
];
