// SOURCE OF TRUTH for curriculum seed data.
// Fields marked ORIGINAL are copied verbatim from
// data/source/Track_B_Technical_AI_Curriculum.xlsx. Everything under `supp`,
// `category`, `hours`, `difficulty`, and clause-level checklist items is
// supplementary workspace content and is flagged as such in the UI.

export const TITLE = "Track B technical AI curriculum: 5–10 years";

// Each topic: sentences = [ [ORIGINAL sentence, [clause checklist items]] ]
export const topics = [
  {
    id: "T01", kind: "theory", title: "Engineering refresh for AI services",
    concepts: "Python typing, dataclasses, modules and packages. Refresh service boundaries, configuration, errors, Git/PR reviews, SQL indexes/transactions, async I/O and unit/integration tests.",
    tools: "Python 3; Git; PostgreSQL; pytest; existing stack",
    category: "Foundations", hours: 12, difficulty: "Foundation",
    sentences: [
      ["Python typing, dataclasses, modules and packages.", ["Python typing", "Dataclasses", "Modules and packages"]],
      ["Refresh service boundaries, configuration, errors, Git/PR reviews, SQL indexes/transactions, async I/O and unit/integration tests.",
        ["Service boundaries", "Configuration", "Errors", "Git/PR reviews", "SQL indexes", "SQL transactions", "Async I/O", "Unit tests", "Integration tests"]],
    ],
    supp: {
      summary: "A fast refresh of the engineering habits an AI service depends on. The goal is a codebase where boundaries are explicit, failures are typed, and tests catch regressions before a model ever gets involved.",
      terms: [["Service boundary", "The line where your code meets another system (HTTP, DB, queue). Validate and translate at the boundary, not deep inside."], ["Dataclass", "A lightweight typed record; pairs well with Pydantic when validation is needed."], ["Transaction", "A group of statements that succeed or fail together."], ["Async I/O", "Concurrency for waiting on network or disk without blocking threads."]],
      mistakes: ["Reading environment variables all over the code instead of one typed settings object.", "Catching bare `Exception` and hiding the real failure.", "Integration tests that depend on a shared, mutable database."],
      takeaways: ["Type the data that crosses a boundary.", "Configuration is data: load it once, validate it, inject it.", "A fresh checkout should run its own tests."],
      code: { lang: "python", title: "Typed settings loaded once", body: "from dataclasses import dataclass\nimport os\n\n@dataclass(frozen=True)\nclass Settings:\n    database_url: str\n    request_timeout_s: float = 10.0\n\ndef load_settings() -> Settings:\n    return Settings(database_url=os.environ[\"DATABASE_URL\"])" },
    },
  },
  {
    id: "T02", kind: "theory", title: "Authenticated document backend",
    concepts: "Typed APIs, dependency injection, JWT/OAuth and authorization. Learn safe uploads, object storage, metadata/migrations, background jobs and status. Understand UI loading/errors and WebSocket progress.",
    tools: "FastAPI; Pydantic; SQL; object storage; queue; HTTP/WebSockets",
    category: "Foundations", hours: 16, difficulty: "Intermediate",
    sentences: [
      ["Typed APIs, dependency injection, JWT/OAuth and authorization.", ["Typed APIs", "Dependency injection", "JWT/OAuth", "Authorization"]],
      ["Learn safe uploads, object storage, metadata/migrations, background jobs and status.", ["Safe uploads", "Object storage", "Metadata and migrations", "Background jobs and status"]],
      ["Understand UI loading/errors and WebSocket progress.", ["UI loading and error states", "WebSocket progress"]],
    ],
    supp: {
      summary: "The backbone of P01: an API that knows who is calling, accepts files safely, records what it stored, and reports long-running work honestly.",
      terms: [["JWT", "A signed token carrying claims. Verify signature, expiry and audience server-side."], ["Dependency injection", "Passing collaborators (DB session, current user) into handlers so they can be swapped in tests."], ["Authorization", "What an authenticated caller is allowed to do; distinct from authentication."], ["Job status", "A persisted record (queued, running, succeeded, failed) the UI can poll or subscribe to."]],
      mistakes: ["Trusting the uploaded filename or content-type.", "Authenticating but never checking ownership of the resource.", "Keeping job state only in memory so a restart loses it."],
      takeaways: ["Authorize every resource access, not just every request.", "Validate size, type and content of uploads.", "Persist job state; progress is a view of it."],
      code: { lang: "python", title: "Current user as a dependency", body: "from fastapi import Depends, FastAPI, HTTPException\n\napp = FastAPI()\n\nasync def current_user(token: str = Depends(oauth2_scheme)) -> User:\n    user = verify_jwt(token)  # signature, expiry, audience\n    if user is None:\n        raise HTTPException(status_code=401)\n    return user\n\n@app.get(\"/documents/{doc_id}\")\nasync def get_doc(doc_id: str, user: User = Depends(current_user)):\n    return await repo.get_owned(doc_id, owner_id=user.id)" },
    },
  },
  {
    id: "T03", kind: "theory", title: "Reliable LLM application design",
    concepts: "Tokens, context, sampling and model choice. Use system/task instructions, examples, decomposition and versioned prompts. Validate structured output and tool calls. Handle streaming, timeout, retry, refusal and fallback.",
    tools: "Approved model API/mock; JSON Schema; Pydantic; HTTP client",
    category: "LLM Systems", hours: 14, difficulty: "Intermediate",
    sentences: [
      ["Tokens, context, sampling and model choice.", ["Tokens", "Context", "Sampling", "Model choice"]],
      ["Use system/task instructions, examples, decomposition and versioned prompts.", ["System/task instructions", "Examples", "Decomposition", "Versioned prompts"]],
      ["Validate structured output and tool calls.", ["Validate structured output", "Validate tool calls"]],
      ["Handle streaming, timeout, retry, refusal and fallback.", ["Streaming", "Timeout", "Retry", "Refusal", "Fallback"]],
    ],
    supp: {
      summary: "Treat the model as an unreliable remote dependency that returns text. Reliability comes from the contract you wrap around it: schemas, versions, limits and fallbacks.",
      terms: [["Token", "The unit a model reads and writes; limits and cost are measured in tokens."], ["Sampling", "Parameters such as temperature that control output randomness."], ["Structured output", "Model output constrained to a schema, validated before use."], ["Refusal", "A model declining to answer; a normal outcome your code must handle."]],
      mistakes: ["Parsing model text with regexes instead of validating a schema.", "Retrying non-idempotent operations blindly.", "Editing prompts in place with no version identifier."],
      takeaways: ["Validate before you trust.", "Every model call needs a timeout and a defined failure path.", "Version prompts so results are reproducible."],
      code: { lang: "python", title: "Validate structured output", body: "from pydantic import BaseModel, ValidationError\n\nclass Incident(BaseModel):\n    title: str\n    severity: int\n\ndef parse(raw: str) -> Incident | None:\n    try:\n        return Incident.model_validate_json(raw)\n    except ValidationError:\n        return None  # caller decides: retry, repair or fall back" },
    },
  },
  {
    id: "T04", kind: "theory", title: "AI evaluation and regression",
    concepts: "Version cases and separate development/holdout sets. Use exact checks, text rubrics and human review. Measure retrieval, answer support, tool/action accuracy, latency and cost. Inspect repeated-run and grader disagreement.",
    tools: "pytest/equivalent; evaluation harness; JSON/CSV fixtures",
    category: "LLM Systems", hours: 12, difficulty: "Intermediate",
    sentences: [
      ["Version cases and separate development/holdout sets.", ["Version evaluation cases", "Separate development and holdout sets"]],
      ["Use exact checks, text rubrics and human review.", ["Exact checks", "Text rubrics", "Human review"]],
      ["Measure retrieval, answer support, tool/action accuracy, latency and cost.", ["Retrieval", "Answer support", "Tool/action accuracy", "Latency", "Cost"]],
      ["Inspect repeated-run and grader disagreement.", ["Repeated-run variance", "Grader disagreement"]],
    ],
    supp: {
      summary: "Evaluation turns “it seems better” into evidence. Cases are versioned data; the holdout stays untouched until you are ready to judge.",
      terms: [["Holdout set", "Cases never used while tuning, so they estimate real performance."], ["Rubric", "Explicit criteria a grader (human or model) applies to text answers."], ["Regression", "A previously passing case that now fails."], ["Grader disagreement", "Different graders scoring the same output differently — a signal the rubric is vague."]],
      mistakes: ["Tuning prompts against the holdout.", "Reporting one run of a non-deterministic system.", "Scoring retrieval and answer quality as a single number."],
      takeaways: ["Measure components separately.", "Run more than once.", "Keep cases in version control."],
      code: { lang: "python", title: "Eval cases as data", body: "import json, pytest\n\nCASES = json.load(open(\"evals/dev_v3.json\"))\n\n@pytest.mark.parametrize(\"case\", CASES, ids=lambda c: c[\"id\"])\ndef test_extraction(case):\n    out = run_pipeline(case[\"input\"])\n    assert out.severity == case[\"expected\"][\"severity\"]" },
    },
  },
  {
    id: "T05", kind: "theory", title: "RAG ingestion and search",
    concepts: "Parse PDF/DOCX/text and understand OCR limits. Compare chunk size/overlap and semantic boundaries. Preserve metadata. Compare embeddings, vector stores, top-k/filtering, hybrid search and reranking.",
    tools: "Document parser; approved embeddings; PostgreSQL/pgvector or approved store",
    category: "Retrieval", hours: 16, difficulty: "Intermediate",
    sentences: [
      ["Parse PDF/DOCX/text and understand OCR limits.", ["Parse PDF", "Parse DOCX", "Parse text", "OCR limits"]],
      ["Compare chunk size/overlap and semantic boundaries.", ["Chunk size", "Chunk overlap", "Semantic boundaries"]],
      ["Preserve metadata.", ["Preserve metadata"]],
      ["Compare embeddings, vector stores, top-k/filtering, hybrid search and reranking.", ["Embeddings", "Vector stores", "Top-k and filtering", "Hybrid search", "Reranking"]],
    ],
    supp: {
      summary: "Retrieval quality is decided mostly before the model is called: how documents are parsed, split, labelled and indexed.",
      terms: [["Chunk", "A passage stored and retrieved as a unit."], ["Embedding", "A vector representing meaning; nearby vectors are similar."], ["Hybrid search", "Combining keyword and vector scores."], ["Reranker", "A second-stage model that re-orders top candidates."]],
      mistakes: ["Dropping page numbers and section titles, which citations need later.", "Choosing chunk size once and never testing alternatives.", "Assuming scanned PDFs have extractable text."],
      takeaways: ["Metadata captured at ingestion is what makes citations and filters possible.", "Compare choices with a retrieval metric, not intuition."],
      code: { lang: "sql", title: "Nearest chunks with a filter (pgvector)", body: "SELECT id, content\nFROM chunks\nWHERE tenant_id = $1\nORDER BY embedding <=> $2\nLIMIT 8;" },
    },
  },
  {
    id: "T06", kind: "theory", title: "Grounding and access-aware data",
    concepts: "Assemble context, cite supporting passages and abstain without evidence. Enforce user/document/tenant access. Version the corpus and test incremental refresh, deletion, stale data and isolation.",
    tools: "SQL; corpus/index manifest; access filters; citation tests",
    category: "Retrieval", hours: 12, difficulty: "Advanced",
    sentences: [
      ["Assemble context, cite supporting passages and abstain without evidence.", ["Assemble context", "Cite supporting passages", "Abstain without evidence"]],
      ["Enforce user/document/tenant access.", ["User access", "Document access", "Tenant access"]],
      ["Version the corpus and test incremental refresh, deletion, stale data and isolation.", ["Version the corpus", "Test incremental refresh", "Test deletion", "Test stale data", "Test isolation"]],
    ],
    supp: {
      summary: "A grounded answer is traceable to passages the caller is allowed to see. Access control belongs in the retrieval query, not in the prompt.",
      terms: [["Grounding", "Answering only from supplied evidence."], ["Abstention", "Declining to answer when evidence is missing."], ["Corpus manifest", "A versioned record of what is indexed."], ["Tenant isolation", "One customer’s data is never retrievable by another."]],
      mistakes: ["Filtering results after retrieval instead of inside the query.", "Leaving deleted documents’ chunks in the index.", "Citations that exist but do not support the claim."],
      takeaways: ["Filter first, then rank.", "Test deletion and isolation explicitly.", "No evidence means no answer."],
      code: { lang: "python", title: "Abstain without evidence", body: "hits = retrieve(query, tenant_id=user.tenant_id, user_id=user.id)\nif not hits or hits[0].score < MIN_SCORE:\n    return Answer(text=\"I can't find support for that in your documents.\", citations=[])" },
    },
  },
  {
    id: "T07", kind: "theory", title: "Tools and enterprise integration",
    concepts: "Typed tools over APIs, databases, files and enterprise services. Propagate OAuth/service-account/user context. Verify webhook signatures, retries, idempotency, audit events and quotas. Understand MCP/connector boundaries.",
    tools: "REST/JSON; OAuth; mock ticketing/API; contract tests; MCP awareness",
    category: "Agents & Integration", hours: 14, difficulty: "Advanced",
    sentences: [
      ["Typed tools over APIs, databases, files and enterprise services.", ["Typed tools over APIs", "Typed tools over databases", "Typed tools over files", "Typed tools over enterprise services"]],
      ["Propagate OAuth/service-account/user context.", ["Propagate OAuth context", "Propagate service-account context", "Propagate user context"]],
      ["Verify webhook signatures, retries, idempotency, audit events and quotas.", ["Verify webhook signatures", "Retries", "Idempotency", "Audit events", "Quotas"]],
      ["Understand MCP/connector boundaries.", ["MCP/connector boundaries"]],
    ],
    supp: {
      summary: "A tool is a typed function the model may request. Your code decides whether the request is valid, permitted and safe to execute.",
      terms: [["Idempotency key", "A client-chosen key making a repeated request safe."], ["Webhook signature", "An HMAC proving the sender and body integrity."], ["Audit event", "An append-only record of who did what."], ["MCP", "Model Context Protocol, a standard way to expose tools and data to models."]],
      mistakes: ["Running tools with a broad service account instead of the caller’s identity.", "Comparing signatures with `==` rather than a constant-time compare.", "No dedupe for webhook redeliveries."],
      takeaways: ["Validate arguments against a schema before executing.", "Propagate identity; never widen it.", "Assume every event can arrive twice."],
      code: { lang: "python", title: "Verify a webhook signature", body: "import hmac, hashlib\n\ndef verify(body: bytes, header: str, secret: bytes) -> bool:\n    expected = hmac.new(secret, body, hashlib.sha256).hexdigest()\n    return hmac.compare_digest(expected, header)" },
    },
  },
  {
    id: "T08", kind: "theory", title: "LangGraph and controlled workflows",
    concepts: "Choose workflow versus agent. Learn state, nodes, edges, routing, loops, short-term memory and checkpoints. Control iterative retrieval, approval/escalation, resume and budgets. Explain multi-agent trade-offs.",
    tools: "LangGraph; typed state/tools; persistent checkpoints",
    category: "Agents & Integration", hours: 16, difficulty: "Advanced",
    sentences: [
      ["Choose workflow versus agent.", ["Choose workflow versus agent"]],
      ["Learn state, nodes, edges, routing, loops, short-term memory and checkpoints.", ["State", "Nodes", "Edges", "Routing", "Loops", "Short-term memory", "Checkpoints"]],
      ["Control iterative retrieval, approval/escalation, resume and budgets.", ["Iterative retrieval control", "Approval/escalation", "Resume", "Budgets"]],
      ["Explain multi-agent trade-offs.", ["Multi-agent trade-offs"]],
    ],
    supp: {
      summary: "Prefer a fixed workflow when the steps are known; reach for an agent only when the path genuinely varies. LangGraph makes state, routing and recovery explicit.",
      terms: [["State", "The typed object passed between nodes."], ["Node / edge", "A step and a (possibly conditional) transition."], ["Checkpoint", "A persisted snapshot of state enabling resume and replay."], ["Budget", "Hard limits on steps, time or cost that stop loops."]],
      mistakes: ["Unbounded loops with no step or cost cap.", "Side-effecting nodes that are not safe to replay.", "Using multiple agents where one workflow would do."],
      takeaways: ["Every loop needs a budget.", "Approval gates sit before side effects.", "Design nodes so resume is safe."],
      code: { lang: "python", title: "A minimal graph with a conditional edge", body: "from langgraph.graph import StateGraph, END\n\ng = StateGraph(State)\ng.add_node(\"retrieve\", retrieve)\ng.add_node(\"answer\", answer)\ng.add_conditional_edges(\"retrieve\", route, {\"enough\": \"answer\", \"more\": \"retrieve\", \"stop\": END})\ng.set_entry_point(\"retrieve\")\napp = g.compile(checkpointer=checkpointer)" },
    },
  },
  {
    id: "T09", kind: "theory", title: "Security and reliability controls",
    concepts: "Input/output policy checks, injection defenses, secrets, data protection and least privilege. Test timeouts, bounded backoff, fallback, idempotency, cancellation and circuit-breaker behavior.",
    tools: "OWASP Gen AI guidance; fault fixtures; server-side controls",
    category: "Production", hours: 14, difficulty: "Advanced",
    sentences: [
      ["Input/output policy checks, injection defenses, secrets, data protection and least privilege.", ["Input/output policy checks", "Injection defenses", "Secrets", "Data protection", "Least privilege"]],
      ["Test timeouts, bounded backoff, fallback, idempotency, cancellation and circuit-breaker behavior.", ["Test timeouts", "Test bounded backoff", "Test fallback", "Test idempotency", "Test cancellation", "Test circuit-breaker behavior"]],
    ],
    supp: {
      summary: "Security controls must be enforced server-side, outside the model. Reliability controls are tested by injecting the faults they exist for.",
      terms: [["Prompt injection", "Untrusted text that tries to override instructions."], ["Least privilege", "Give each component only the access it needs."], ["Bounded backoff", "Retries with growing delays and a hard cap."], ["Circuit breaker", "Stops calling a failing dependency for a cool-down period."]],
      mistakes: ["Relying on the system prompt as a security boundary.", "Logging secrets or raw personal data.", "Infinite retries."],
      takeaways: ["The model suggests; the server decides.", "A control you have not tested is an assumption."],
      code: { lang: "python", title: "Bounded retry with jitter", body: "import random, time\n\ndef call_with_retry(fn, attempts=3, base=0.2, cap=2.0):\n    for i in range(attempts):\n        try:\n            return fn()\n        except TransientError:\n            if i == attempts - 1:\n                raise\n            time.sleep(min(cap, base * 2**i) * random.random())" },
    },
  },
  {
    id: "T10", kind: "theory", title: "Observability, performance and cost",
    concepts: "Correlate API/retrieval/model/tool traces and versions. Measure latency percentiles and cost per completed task. Compare scoped caching, batching, concurrency and streaming without losing quality or access controls.",
    tools: "OpenTelemetry/equivalent; structured logs; load-test tool; usage records",
    category: "Production", hours: 12, difficulty: "Advanced",
    sentences: [
      ["Correlate API/retrieval/model/tool traces and versions.", ["Correlate API traces", "Correlate retrieval traces", "Correlate model traces", "Correlate tool traces", "Record versions"]],
      ["Measure latency percentiles and cost per completed task.", ["Latency percentiles", "Cost per completed task"]],
      ["Compare scoped caching, batching, concurrency and streaming without losing quality or access controls.", ["Scoped caching", "Batching", "Concurrency", "Streaming", "Preserve quality and access controls"]],
    ],
    supp: {
      summary: "One trace ID should follow a request across API, retrieval, model and tool calls, carrying the prompt and corpus versions. Optimize only against stated workloads.",
      terms: [["Trace / span", "A request’s path and its timed steps."], ["p95", "95% of requests are faster than this."], ["Cost per completed task", "Total spend divided by successfully finished tasks."], ["Scoped cache", "A cache keyed by user or tenant so entries never leak."]],
      mistakes: ["Reporting average latency only.", "Sharing a cache across tenants.", "Logging raw prompts that contain personal data."],
      takeaways: ["Percentiles beat averages.", "Cache keys include the access scope.", "Cost is per task, not per call."],
      code: { lang: "python", title: "A span around a model call", body: "from opentelemetry import trace\ntracer = trace.get_tracer(\"assistant\")\n\nwith tracer.start_as_current_span(\"llm.call\") as span:\n    span.set_attribute(\"prompt.version\", PROMPT_VERSION)\n    result = client.generate(prompt)\n    span.set_attribute(\"tokens.total\", result.usage.total)" },
    },
  },
  {
    id: "T11", kind: "theory", title: "Cloud deployment and operations",
    concepts: "Linux processes/ports/permissions/configuration, DNS/TLS, Docker images/networks/volumes and CI/CD. Connect approved compute, database and storage. Test health/readiness, rollback and restore. Know Kubernetes/IaC trade-offs.",
    tools: "Linux; Docker; existing CI/cloud; Kubernetes/Terraform awareness",
    category: "Production", hours: 16, difficulty: "Intermediate",
    sentences: [
      ["Linux processes/ports/permissions/configuration, DNS/TLS, Docker images/networks/volumes and CI/CD.",
        ["Linux processes", "Linux ports", "Linux permissions", "Linux configuration", "DNS", "TLS", "Docker images", "Docker networks", "Docker volumes", "CI/CD"]],
      ["Connect approved compute, database and storage.", ["Approved compute", "Approved database", "Approved storage"]],
      ["Test health/readiness, rollback and restore.", ["Test health/readiness", "Test rollback", "Test restore"]],
      ["Know Kubernetes/IaC trade-offs.", ["Kubernetes/IaC trade-offs"]],
    ],
    supp: {
      summary: "A service is not done until another person can deploy it, see it is healthy, undo a bad release and restore its data.",
      terms: [["Liveness vs readiness", "Liveness: the process is alive. Readiness: it can serve traffic (dependencies reachable)."], ["Rollback", "Returning to the previous known-good release."], ["Restore", "Recovering data from a backup; only proven by actually doing it."], ["IaC", "Infrastructure defined in version-controlled code."]],
      mistakes: ["Health checks that always return 200.", "Backups never test-restored.", "Secrets baked into images."],
      takeaways: ["Rehearse rollback and restore.", "Keep configuration outside the image."],
      code: { lang: "yaml", title: "Compose healthcheck", body: "services:\n  api:\n    image: assistant-api:latest\n    healthcheck:\n      test: [\"CMD\", \"curl\", \"-f\", \"http://localhost:8000/ready\"]\n      interval: 10s\n      retries: 3" },
    },
  },
  {
    id: "T12", kind: "theory", title: "Technical solution design",
    concepts: "Choose conventional code, LLM, RAG or workflow from technical constraints. Document component/data flows, identity, integration contracts, failure modes and scaling assumptions. Defend trade-offs with working evidence.",
    tools: "Architecture diagrams; decision notes; API contracts; test reports",
    category: "Design", hours: 12, difficulty: "Advanced",
    sentences: [
      ["Choose conventional code, LLM, RAG or workflow from technical constraints.", ["Choose between conventional code, LLM, RAG or workflow"]],
      ["Document component/data flows, identity, integration contracts, failure modes and scaling assumptions.", ["Component/data flows", "Identity", "Integration contracts", "Failure modes", "Scaling assumptions"]],
      ["Defend trade-offs with working evidence.", ["Defend trade-offs with working evidence"]],
    ],
    supp: {
      summary: "The synthesis topic: pick the simplest approach that meets the constraints, write down how it fails, and back each decision with something you ran.",
      terms: [["Decision note", "A short record of options, the choice and why."], ["Failure mode", "A specific way a component can fail, with its expected handling."], ["Integration contract", "The agreed request/response shape between components."]],
      mistakes: ["Using an LLM where a deterministic rule works.", "Diagrams with no identity or data-flow detail.", "Trade-offs defended by opinion, not evidence."],
      takeaways: ["Simplest sufficient approach wins.", "Evidence beats assertion."],
      code: { lang: "markdown", title: "Decision note skeleton", body: "# Decision: retrieval strategy\n**Context** …\n**Options** keyword / vector / hybrid\n**Decision** hybrid\n**Evidence** recall@8 0.71 → 0.84 (eval run 2025-xx)\n**Consequences** extra index to maintain" },
    },
  },
  // ---------------- Optional bridges ----------------
  {
    id: "B01", kind: "bridge", title: "Python interoperability",
    concepts: "Refresh Python types, packages, environments, exceptions and async where needed. Map existing Java/Spring or TypeScript knowledge to the reference AI service.",
    tools: "Python 3; existing editor/package tooling", path: "Optional bridge",
    category: "Optional Bridges", hours: 4, difficulty: "Foundation",
    sentences: [
      ["Refresh Python types, packages, environments, exceptions and async where needed.", ["Python types", "Packages", "Environments", "Exceptions", "Async (where needed)"]],
      ["Map existing Java/Spring or TypeScript knowledge to the reference AI service.", ["Map existing Java/Spring or TypeScript knowledge to the reference AI service"]],
    ],
    supp: { summary: "Use the entry check to decide whether you need this. Skip it if the reference service already reads naturally." },
  },
  {
    id: "B02", kind: "bridge", title: "API and automated tests",
    concepts: "Refresh HTTP/JSON, Git, typed contracts, fixtures and API tests. A clean checkout should run and catch a seeded defect.",
    tools: "Git; FastAPI/Pydantic; pytest or existing equivalents", path: "Optional bridge",
    category: "Optional Bridges", hours: 4, difficulty: "Foundation",
    sentences: [
      ["Refresh HTTP/JSON, Git, typed contracts, fixtures and API tests.", ["HTTP/JSON", "Git", "Typed contracts", "Fixtures", "API tests"]],
      ["A clean checkout should run and catch a seeded defect.", ["A clean checkout runs and catches a seeded defect"]],
    ],
    supp: { summary: "Done when a fresh clone runs its tests and a deliberately seeded bug turns them red." },
  },
  {
    id: "B03", kind: "bridge", title: "SQL and data boundaries",
    concepts: "Refresh joins, indexes, transactions, parameterized queries and user-scoped reads before retrieval work.",
    tools: "PostgreSQL; SQL; synthetic accounts", path: "Optional bridge",
    category: "Optional Bridges", hours: 3, difficulty: "Foundation",
    sentences: [
      ["Refresh joins, indexes, transactions, parameterized queries and user-scoped reads before retrieval work.", ["Joins", "Indexes", "Transactions", "Parameterized queries", "User-scoped reads"]],
    ],
    supp: { summary: "Best done before the retrieval topics (T05–T06)." },
  },
  {
    id: "B04", kind: "bridge", title: "Containers and async services",
    concepts: "Refresh Docker, configuration/secrets, timeouts, background jobs, retries and cancellation before deployment.",
    tools: "Docker; existing runtime; mock dependencies", path: "Optional bridge",
    category: "Optional Bridges", hours: 3, difficulty: "Foundation",
    sentences: [
      ["Refresh Docker, configuration/secrets, timeouts, background jobs, retries and cancellation before deployment.", ["Docker", "Configuration/secrets", "Timeouts", "Background jobs", "Retries", "Cancellation"]],
    ],
    supp: { summary: "Best done before the deployment topic (T11)." },
  },
];

export const projects = [
  {
    id: "P01", title: "Authenticated document + LLM service",
    build: "Extend a starter service with authenticated upload, metadata persistence, a background job/status API and typed incident extraction. Add streamed output or progress handling using supplied synthetic fixtures.",
    evidence: "Fresh checkout and auth/validation tests pass. Invalid uploads and model failures fail safely. Persist job state. Verify partial/cancelled streams and compare baseline/held-out results.",
    stack: ["FastAPI", "Pydantic", "SQL", "Object storage", "Queue", "pytest"],
    related: ["T02", "T03", "T04"],
    impl: ["Extend a starter service", "Authenticated upload", "Metadata persistence", "Background job/status API", "Typed incident extraction", "Streamed output or progress handling", "Use supplied synthetic fixtures"],
    acceptance: ["Fresh checkout and auth/validation tests pass.", "Invalid uploads and model failures fail safely.", "Persist job state.", "Verify partial/cancelled streams and compare baseline/held-out results."],
  },
  {
    id: "P02", title: "Access-aware knowledge assistant",
    build: "Extend P01 with repeatable parsing, chunking and retrieval over synthetic manuals. Compare chunking/search choices and test whether reranking helps. Return grounded answers with citations.",
    evidence: "Measure retrieval and answer quality separately. Citations support claims. Verify user/tenant isolation, corpus updates and deletion. Explain OCR/parsing failures and unsupported answers.",
    stack: ["PostgreSQL", "pgvector", "Document parser", "Embeddings"],
    related: ["T05", "T06", "T04"],
    impl: ["Extend P01", "Repeatable parsing", "Chunking", "Retrieval over synthetic manuals", "Compare chunking/search choices", "Test whether reranking helps", "Return grounded answers with citations"],
    acceptance: ["Measure retrieval and answer quality separately.", "Citations support claims.", "Verify user/tenant isolation, corpus updates and deletion.", "Explain OCR/parsing failures and unsupported answers."],
  },
  {
    id: "P03", title: "LangGraph enterprise workflow",
    build: "Extend P02 with two safe mock tools, identity propagation, an event/webhook and an approval-protected simulated action. Use explicit LangGraph state, routing and checkpoint recovery.",
    evidence: "Invalid tools/arguments and denied identities fail. Signed-event and duplicate tests pass. Rejected actions stay unexecuted. Resume/replay is safe and step/time/cost limits stop loops.",
    stack: ["LangGraph", "Typed state/tools", "Persistent checkpoints", "Mock ticketing/API"],
    related: ["T07", "T08"],
    impl: ["Extend P02", "Two safe mock tools", "Identity propagation", "An event/webhook", "An approval-protected simulated action", "Explicit LangGraph state", "Routing", "Checkpoint recovery"],
    acceptance: ["Invalid tools/arguments and denied identities fail.", "Signed-event and duplicate tests pass.", "Rejected actions stay unexecuted.", "Resume/replay is safe and step/time/cost limits stop loops."],
  },
  {
    id: "P04", title: "Production controls and diagnostics",
    build: "Harden P03 using a threat model, control/failure matrix and adversarial fixtures. Inject provider/tool/database faults. Compare caching, concurrency or batching under a stated workload.",
    evidence: "Critical security tests pass. Show bounded retries, fallback and safe failure. Redacted traces reconstruct faults. Report task quality, action accuracy, p95 latency and cost with remaining failures.",
    stack: ["OpenTelemetry", "Structured logs", "Load-test tool", "Fault fixtures"],
    related: ["T09", "T10"],
    impl: ["Harden P03", "Threat model", "Control/failure matrix", "Adversarial fixtures", "Inject provider faults", "Inject tool faults", "Inject database faults", "Compare caching, concurrency or batching under a stated workload"],
    acceptance: ["Critical security tests pass.", "Show bounded retries, fallback and safe failure.", "Redacted traces reconstruct faults.", "Report task quality, action accuracy, p95 latency and cost with remaining failures."],
  },
  {
    id: "P05", title: "Enterprise operations capstone",
    build: "Package the same system with CI and deploy to an approved sandbox. Produce component/integration diagrams, identity/data flows and technical decision notes. Rehearse alerting, rollback and restore.",
    evidence: "Another engineer reproduces the service, regression suite and fresh final holdout. Verify health/readiness, audit events and recovery. Defend architecture, security and capacity assumptions.",
    stack: ["Docker", "CI/CD", "Approved sandbox", "Architecture diagrams"],
    related: ["T11", "T12"],
    impl: ["Package the same system with CI", "Deploy to an approved sandbox", "Component/integration diagrams", "Identity/data flows", "Technical decision notes", "Rehearse alerting", "Rehearse rollback", "Rehearse restore"],
    acceptance: ["Another engineer reproduces the service, regression suite and fresh final holdout.", "Verify health/readiness, audit events and recovery.", "Defend architecture, security and capacity assumptions."],
  },
];

// ORIGINAL reference table. `topics` association is a workspace suggestion.
export const references = [
  { kind: "API reference", title: "FastAPI tutorial", url: "https://fastapi.tiangolo.com/tutorial/", topics: ["T02"], projects: ["P01"] },
  { kind: "Retrieval reference", title: "pgvector documentation", url: "https://github.com/pgvector/pgvector", topics: ["T05", "T06"], projects: ["P02"] },
  { kind: "Workflow reference", title: "LangGraph overview", url: "https://docs.langchain.com/oss/python/langgraph/overview", topics: ["T08"], projects: ["P03"] },
  { kind: "Telemetry reference", title: "OpenTelemetry documentation", url: "https://opentelemetry.io/docs/", topics: ["T10"], projects: ["P04"] },
  { kind: "Security reference", title: "OWASP Gen AI risks", url: "https://genai.owasp.org/llm-top-10/", topics: ["T09"], projects: ["P04"] },
];

// Suggested (NOT mandatory) bridge relevance.
export const bridgeSuggests = { B01: ["T01"], B02: ["T01", "T02"], B03: ["T05", "T06"], B04: ["T11"] };
