# Knowledge Graph Studio — Workflow and Architecture Assessment

## 1. Executive summary

Knowledge Graph Studio is an authenticated, workspace-oriented application for turning structured and document data into governed knowledge-graph artifacts, then exploring, analyzing, publishing and questioning those artifacts. The repository implements a React/TypeScript frontend, FastAPI backend, Python data pipeline, SQLite-backed application metadata/audit/library repositories, filesystem-backed session artifacts, optional PostgreSQL source access and optional Neo4j publication.

The implemented path is: create/recover workspace → define scope → connect/select source(s) → extract and analyze schema → design/review/validate ontology → plan and execute graph build → validate → persist snapshot → explore/introspect/analyze/ask questions. The backend is authoritative for stage prerequisites and workflow policy. The default policy is `governed`; `poc_validation_only` hides stages 6, 7 and 9 and changes prerequisites for stages 8 and 10.

The code contains substantial support for lineage, evidence, temporal filtering, semantic diffs, dependency/impact/what-if analysis, root-cause analysis, audit capture, source reconnection, snapshots and Copilot orchestration. Some enterprise connectors, AI providers and production integrations are configuration-dependent and were not runtime-verified in this read-only assessment.

## 2. Technology and architecture

| Layer | Implementation evidence | Role |
|---|---|---|
| UI | React 19, TypeScript, Vite, React Router, MUI, Tailwind utilities, Lucide, TanStack Query, Zustand | Authenticated shell, workspace workflow, graph exploration, audit and insights views |
| API | FastAPI routers under `backend/app/api`, Pydantic DTOs, API envelope `Result` | Authenticated REST API under `/api/v1` |
| Workflow | `backend/app/services/workflow.py`, `workflow_policy.py`, `kg_pipeline/core/context.py` | Stage gates, operation locking, checkpointing, stage results and policy-specific prerequisites |
| Pipeline | `data_pipeline/src/kg_pipeline`, 16 numbered stages | Source processing, metadata, ontology, extraction, quality, ER, graph construction, validation and persistence |
| Metadata/audit | SQLite repositories under `backend/app/repositories` and `services/audit_capture.py` | Workspace/library/recovery metadata, append-only audit events, graph registry |
| Session artifacts | Workspace/session root configured by `KG_STORAGE_DIR`; session checkpoint/recovery repositories | Drafts, manifests, reports, graph artifacts, snapshots and recovery state |
| Source access | Connector implementations under `preprocessing/connectors`, `source_connections.py`, source network policy | CSV, PostgreSQL, sample, object/cloud and composite source paths; exact availability depends on configuration/dependencies |
| Graph | NetworkX in-process graph services and pipeline builder; optional Neo4j publication | Draft/snapshot analysis, graph exports, publication and query paths |
| AI | Gemini, Groq, Ollama and enterprise-provider service modules plus Copilot router/orchestrator | Optional ontology suggestions, Copilot/GraphRAG fallback and provider-specific execution |
| Deployment | `docker/frontend.Dockerfile`, `docker/backend.Dockerfile`, `docker/compose.yaml`, Nginx | Separate frontend/backend containers; PostgreSQL and Neo4j are compose profiles |

Request flow: browser → Nginx frontend and `/api/v1` proxy → FastAPI router → authenticated dependency/current user → workspace/session operation gate → service/pipeline/repository → checkpoint/artifact/audit persistence. `AuditRoute` and explicit audit capture record API/workflow activity where configured.

## 3. Module inventory

| Module / UI | Main functionality | Primary references | Status |
|---|---|---|---|
| Authentication | Login, current-user validation, token storage, sign-out/401 reset | `features/auth/LoginPage.tsx`, `api/authApi.ts`, `api/auth.py`, `core/security.py` | Implemented; deployment secret/configuration dependent |
| App shell/navigation | Sidebar, active workspace context, global navigation, stage continuation/help | `App.tsx`, `app/layout/AppShell.tsx` | Implemented |
| Home/workspace directory | Workspace creation, dashboard KPIs, search/status/sort, recovery/deletion, recent audit activity | `features/overview/OverviewPage.tsx`, `sessions.py` | Implemented |
| Workspace overview | Workspace-specific progress, stage navigation, actions, recovery/source state | `WorkspaceOverview.tsx` | Implemented |
| Domains/business context | Domain catalog, domain selection and business questions | `projects/DomainsPage.tsx`, `ScopePage.tsx`, `library.py`, `constants/businessQuestions.ts` | Implemented; feature flag can disable/relax questions |
| Scope | Goal, project/domain and business-question definition | `ScopePage.tsx`, `ScopeFields.tsx`, `sessions.py` stage 1 | Implemented |
| Sources | Structured connection, upload, candidate discovery/preview/selection, manifests, document source | `SourcesPage.tsx`, `SourceAssets.tsx`, `DocumentSources.tsx`, `sources.py`, `documents.py` | Implemented for supported/configured paths |
| Metadata | Schema extraction, schema analysis and profiling presentation | `MetadataPage.tsx`, `s03_schema_extraction.py`, `s04_schema_analysis.py` | Implemented |
| Ontology Studio | Manual classes/properties/relationships, visual editing and drafts | `OntologyPage.tsx`, `OntologyCanvas.tsx`, `AttributeEditor.tsx`, stages 5/8/9 | Implemented |
| AI suggestions/review/validation | Suggested ontology changes, four-eyes review, validation errors/warnings | `ReviewPages.tsx`, stages 6–8 | Implemented, policy/configuration dependent |
| Build manager/monitor | Plan, extraction, quality, cleaning/ER, construction and validation stages | `BuildPage.tsx`, `BuildMonitor.tsx`, stages 10–15 | Implemented |
| Storage/snapshots/publication | Save/promote/download snapshots, GraphML import/export, publish/reconcile | `StoragePage.tsx`, `graphs.py`, `graph_versions.py`, stage 16 | Implemented; external Neo4j/registry availability dependent |
| Explorer | Interactive graph, entity/relationship exploration, search and graph tools | `ExplorerPage.tsx`, `GraphCanvas.tsx`, `EntityExplorer.tsx` | Implemented |
| Graph Intelligence | Analytics, dependency traversal, impact/what-if, root cause, lineage/evidence, temporal views and diffs | `GraphIntelligenceTools.tsx`, `graphs.py`, pipeline core analytics modules | Implemented in API/UI paths; coverage varies by artifact/data |
| Business Insights | KPI/insight response and charts | `BusinessInsightsPage.tsx`, `insights.py`, `services/insights.py` | Implemented |
| Copilot / GraphRAG | Natural-language graph questions, grounded answers, tools, conversation/export | `GraphQuestions.tsx`, `copilot.py`, Copilot services | Implemented with deterministic and provider-dependent paths |
| Audit/monitoring | Summary, filters, event details, runs, timeline, exports and recent activity | `AuditLogPage.tsx`, `audit.py`, `repositories/audit.py` | Implemented |
| Published graphs | Published graph registry/view selection | `PublishedGraphsPage.tsx`, `graph_versions.py` | Implemented where registry is available |

## 4. Ordered workflow stage inventory

The canonical catalogue is `kg_pipeline.core.context.STAGES`; UI names/routes are in `frontend/src/constants/stageNavigation.ts` and `stages.constants.ts`. The server exposes the active catalogue at `GET /api/v1/stages`.

| ID | UI name / route | Processing purpose and output | Prerequisites | Visibility |
|---:|---|---|---|---|
| 1 | Goal & Scope `/scope` | Persist project/domain, source scope and optional business questions | — | UI-visible; business questions controlled by config |
| 2 | Data Sources `/sources` | Connect/activate source, build source catalog and manifest | — | UI-visible |
| 3 | Schema Extraction & Analysis `/metadata` | Read source schema/catalog and derive metadata | 2, 1 | UI-visible |
| 4 | Schema Analysis `/analysis` (legacy path shares Metadata) | Analyze keys, relationships, candidate semantics and warnings | 3 | UI-visible/legacy presentation |
| 5 | Ontology Studio `/ontology` | Create/edit ontology classes, properties, relationships and mappings | 3, 4 | UI-visible |
| 6 | AI Suggestions `/suggestions` | Generate/check suggestions and candidate mappings; optional provider call | 5 | UI-visible in governed policy; hidden in validation-only |
| 7 | Review & Approval `/review` | Review, approve/reject and record reviewer decisions | 5, 6 | UI-visible in governed policy; hidden in validation-only |
| 8 | Ontology Validation `/validation` | Validate identifiers, mappings, relationships and constraints; block invalid builds | 7; `(5,)` in validation-only policy | UI-visible |
| 9 | Ontology Versioning `/repository` | Persist approved ontology revision/repository metadata | 8 | UI-visible in governed policy; hidden in validation-only |
| 10 | Graph Build Manager `/build/10` | Create build plan and selected graph construction plan | 3, 9; `(3,8)` validation-only | UI-visible |
| 11 | Data Extraction `/build/11` | Extract source records/doc-derived claims into pipeline structures | 10 | UI-visible |
| 12 | Data Quality `/build/12` | Produce quality report and enforce build-blocking conditions | 11 | UI-visible |
| 13 | Cleaning & Entity Resolution `/build/13` | Normalize values, resolve identities and preserve provenance/conflicts | 12 | UI-visible |
| 14 | Graph Construction `/build/14` | Materialize entity/relationship graph with metadata/evidence | 13 | UI-visible |
| 15 | Graph Validation `/build/15` | Validate graph invariants and report errors/warnings | 14 | UI-visible |
| 16 | Storage & Snapshots `/storage` | Persist graph artifact/snapshot, optionally publish/reconcile | 14, 15 | UI-visible |

The headless `pipeline.run_all` confirms the same broad order, but its convenience path starts by connecting source and then runs scope; it auto-creates a default ontology and may skip AI suggestions when `use_groq=False`. The normal server/UI path uses `execute()` and per-stage endpoints rather than necessarily invoking this convenience function.

## 5. Stage-by-stage implementation details

### 1–4: scope, source and metadata

Scope is validated server-side, associates an optional domain, and retains existing business questions when the feature is not required. Source APIs support connection testing, candidate creation, assets, preview, selection, manifest save/activation and health. CSV upload is bounded by configured file count/size/type limits. `s03_schema_extraction` creates a source catalog and schema metadata; `s04_schema_analysis` derives candidate keys/relationships and warnings, including undeclared foreign-key warnings.

### 5–9: ontology lifecycle

The ontology editor persists drafts and mutations through ontology APIs and maintains classes, properties, relationships, mappings, constraints and audit/revision information. Stage 6 is a provider-assisted suggestion path; Stage 7 records review decisions; Stage 8 returns validation results and blocks approval/build when errors exist; Stage 9 persists a version/repository representation. The governed policy makes review/approval and versioning mandatory; validation-only explicitly hides those screens and relaxes the server prerequisites.

### 10–13: build plan, extraction, quality, cleaning and ER

Stage 10 derives a build plan from the confirmed source and ontology. Stage 11 extracts structured records and document claims. Stage 12 produces data-quality findings and must complete successfully before the normal transition. Stage 13 normalizes data and performs identity resolution. Pipeline core modules include naming, context, entity metadata, lineage, explainability, relationship semantics, temporal handling and synchronization history. Exact matching/merging policy is implemented in `preprocessing/identity_resolution.py` and cleaning/ER stage code; provider-specific enrichment is not assumed unless invoked by configuration.

### 14–16: graph, validation and persistence

Stage 14 creates the graph and attaches entity/relationship metadata, evidence and lineage. Stage 15 validates graph structure and quality constraints. Stage 16 persists graph artifacts and snapshot metadata; storage APIs support listing, saving, promoting current, downloading artifacts and GraphML publication/import paths. `graph_versions.py` maintains the published registry; Neo4j is optional and configuration-dependent. Rollback/recovery is represented through workspace checkpoints, snapshot promotion and graph-version repository operations; a full transactional rollback of every external system cannot be confirmed from static inspection.

### Cross-stage execution behavior

`operation()` serializes/guards workspace mutations, `require()`/`require_enabled()` enforce prerequisites and policy, and stage execution checkpoints state. Stage results/events are exposed through session event APIs and audit capture. Errors are surfaced as typed `ApiError` responses where handled; source activation restores the previous manifest on failure. Retry/cancel endpoints exist for documents/build jobs and recovery paths, but retry semantics are stage-specific rather than one universal retry policy.

## 6. Input–processing–output matrix

| Input | Processing | Output / persistence |
|---|---|---|
| Project/domain/questions | Scope validation and normalization | Scope model in workspace checkpoint; audit event |
| CSV uploads | Bounded multipart parsing, catalog and CSV connector | Candidate/source info, selected assets, manifest |
| PostgreSQL credentials/options | Network allowlist/TLS checks, connection and introspection | Source connection/catalog; credentials are not returned |
| Cloud/object connector options | Provider source candidate, asset discovery/selection | Candidate and selected source manifest; availability depends on credentials/SDK |
| Documents/folders/ZIP | Upload validation, parsing, canonical claims/knowledge records | Document identities, previews, claims, evidence and document source manifest |
| Schema/catalog | Key/relationship analysis and semantic hints | Metadata/schema reports and ontology input |
| Ontology draft/mappings | Manual editing, optional suggestions, review and validation | Ontology revisions, validation report, approved repository record |
| Source records/claims + ontology | Extraction, quality checks, cleaning and ER | Normalized records, quality report, identity mappings and lineage |
| Normalized records + ontology | Graph construction and validation | In-memory graph, graph validation report and explainability metadata |
| Valid graph | Snapshot serialization and optional publication | Snapshot/build artifacts, current build registry, download/export endpoints |
| Graph + question | Intent routing, retrieval/tool execution, grounding | Answer, evidence, tables/graph payloads and execution metadata |

## 7. Data connectivity and ingestion

Confirmed connector/source identifiers in generated API types and connector files include sample, CSV, PostgreSQL, MSSQL, Oracle, S3, Azure Blob, Azure ADLS, GCS and BigQuery. `relational_source.py`, `object_source.py`, cloud-specific modules and `provider_sources.py` indicate the intended connector abstraction. The current repository statically confirms connector modules and API types; it does not prove that every cloud driver, credential set or network route is enabled in the running deployment.

Structured flow: test/prepare connection → discover assets → preview selected assets → select assets → add source to manifest → validate unique namespaces and readiness → atomically activate. Composite sources combine selected ready sources and introspect a combined catalog. Documents are a separate source mode with upload, reprocess, preview, claims and evidence endpoints; the manifest uses a `documents` namespace and can coexist through the composite activation path.

The canonical knowledge/document representation is produced by `services/canonical_knowledge.py` and document parser/services. It includes source/document identity, claims, evidence/locators, extracted entities/relationships and metadata. Exact serialized fields should be treated as implementation details of those modules rather than an external stable schema unless covered by DTO/OpenAPI contracts.

Data governance visible in code includes source endpoint allowlists, TLS/DNS/private-address checks, upload limits, sensitive/restricted property filtering in graph services/lineage, ownership checks, audit access filters and document/source reconnection requirements. Profiling and schema discovery are implemented for structured sources; document semantic extraction and cloud integration depend on parser/provider/configuration paths.

## 8. Ontology and semantic modeling

Domain and business questions enter through Scope. Ontology Studio supports classes, properties, relationship semantics, mappings and visual layout. `ontology_models.py`, `relationship_semantics.py`, `ontology.py`, `OntologyCanvas.tsx`, inspectors and editors provide the model/UI split. AI suggestions are optional and reviewed before approval in governed mode. Validation checks are explicit and produce errors/warnings; persisted ontology revisions and audit/repository records support lifecycle tracking. The repository does not establish a universal ontology standard or automatic expert approval; reviewer actions remain user-driven.

## 9. Knowledge graph construction and governance

The build pipeline performs extraction, quality, cleaning/normalization, entity resolution, graph construction and validation. Graph metadata contains lineage records, property contributions, evidence/explainability information and relationship semantics. Property conflicts are represented through contributions and metadata; the exact winner/conflict policy is in the cleaning/ER and graph builder implementations and should be validated against representative data before management commitments.

Implemented graph capabilities include snapshot serialization, publication registry, current snapshot promotion, GraphML import/export, temporal graph views, historical property values, snapshot semantic diffs, lineage lookup, evidence explanations, dependency traversal, impact analysis, what-if disruption and root-cause investigation. Incremental synchronization/change detection has dedicated core and API modules (`synchronization.py`, synchronization history, published reconciliation), but production-scale behavior and external graph reconciliation were not runtime-verified.

## 10. Exploration and intelligence

| Capability | UI/API evidence | Status |
|---|---|---|
| Interactive graph visualization | `ExplorerPage.tsx`, `GraphCanvas.tsx` | Implemented |
| Entity/relationship exploration and search | `EntityExplorer.tsx`, graph APIs | Implemented |
| Neighborhood/dependency expansion | `GraphIntelligenceTools.tsx`, `/dependency-traversal` | Implemented |
| Impact and what-if analysis | `/impact-analysis`, `dependency_impact.py` | Implemented |
| Root-cause investigation | `root_cause.py`, graph API | Implemented in service/API; UI coverage should be verified per route |
| Lineage/evidence/conflicts | `/lineage`, explanation services, explorer views | Implemented; visibility is restricted for sensitive properties |
| Temporal query/snapshot comparison | temporal core and `/snapshots/compare` | Implemented where metadata exists |
| Business KPIs/charts | `BusinessInsightsPage.tsx`, `insights.py`, `InsightsCharts.tsx` | Implemented |
| Saved investigations | investigation API/repository and UI references | Implemented in backend; exact end-user coverage not fully verified statically |
| Exports | GraphML/download, audit CSV/JSON and graph export services | Implemented |

## 11. AI Copilot and GraphRAG

The Copilot API is mounted at `/api/v1/sessions/{session_id}/copilot`. `POST /ask` creates or continues a conversation context, selects the workspace graph/snapshot and calls `InvestigationOrchestrator`; context is stored by `ConversationStore`, cached by `CopilotCache`, and grounded through `copilot_grounding.py`. The router classifies intent, tools are registered by `copilot_tools.py`, and graph question services provide deterministic/structured execution. Results carry answer, evidence, execution and graph/table-oriented data for the frontend visualizations.

The implementation includes schema/ontology-aware context, graph selection, temporal parameters (`as_of`, `recorded_as_of`), grounding/evidence selection, follow-up conversation IDs, reset and export endpoints, privacy/restricted-property handling, request budgets/timeouts and provider modules for Gemini, Groq, Ollama and enterprise sources. The code supports deterministic tools and LLM-assisted fallback, but provider/model availability, exact prompt quality, token savings and all orchestration branches require runtime/provider testing. Insufficient evidence and provider/network failures are handled through typed API/service paths; no claim is made here that every answer is guaranteed correct.

## 12. Workspace lifecycle and governance

Workspace creation is authenticated and owner-scoped. Session state includes source info, completed/historical stages, active jobs, drafts, recovery snapshots, source version and graph/snapshot references. `sessions.py`, `repositories/sessions.py` and `workspace_recovery.py` implement durable listing, reopen, deletion, checkpoint/recovery and source reconnection indicators. Dashboard and audit options filter by owner; audit queries also preserve system events and authorized project visibility.

Governance features include stage prerequisites, workflow policy, four-eyes ontology review, audit events, source-network restrictions, upload limits, restricted/sensitive property suppression, snapshot verification and ownership checks. Failure recovery is stage/job-specific: document/build cancellation/retry endpoints exist, source manifest activation restores the prior manifest on failure, and recovered workspaces can require source reconnection. External side effects such as Neo4j publication cannot be guaranteed atomic with local SQLite/filesystem state based on static code alone.

## 13. End-to-end data flow

1. User authenticates; token and `/auth/me` gate the workspace shell.
2. User creates or reopens an owner-scoped workspace.
3. Scope and domain/business questions are validated and checkpointed.
4. Source candidates are tested, inspected, selected and activated through a manifest.
5. Metadata extraction/analysis produces catalog/schema/semantic hints.
6. Ontology is edited, optionally augmented by AI suggestions, reviewed and validated.
7. Build plan, extraction, data quality and cleaning/ER produce normalized graph inputs.
8. Graph construction materializes entities/relationships plus lineage/evidence metadata.
9. Graph validation gates persistence; snapshots and optional publication are recorded.
10. Explorer, analytics, insights and Copilot consume the graph/draft/snapshot through authorized APIs.
11. Audit capture records relevant workspace, pipeline, source, ontology, publication and system events; monitoring/audit UI consumes the append-only event store.

Cross-cutting controls apply at each boundary: authenticated user ownership, source network policy, operation locking, prerequisite enforcement, validation, bounded uploads/queries, restricted-property filtering, audit capture and checkpoint/recovery.

## 14. SymphonyAI IRIS Foundry alignment

| IRIS concept | Current alignment | Classification |
|---|---|---|
| Connected Intelligence | Multi-source manifests, ontology/semantic modeling, graph construction, lineage/evidence, graph exploration and Copilot | Implemented core alignment; enterprise-scale/connectivity verification pending |
| Industrial Monitoring and Genealogy | Audit/monitoring, temporal metadata, lineage, impact/root-cause and snapshots | Partially to substantially implemented; industrial-specific templates/use cases are not confirmed |
| Predictive Asset Intelligence | Graph analytics and Business Insights provide primitives; no confirmed predictive model/asset-specific product workflow | Partially implemented / roadmap-level alignment |
| Process Optimization | Dependency/impact/what-if and business questions provide analysis primitives | Partially implemented; closed-loop optimization is not confirmed |
| AI-driven application creation | Copilot, ontology suggestions and graph-grounded answers | Implemented AI assistance; autonomous application generation is not confirmed |

## 15. Implementation status matrix

| Area | Classification | Evidence / gap |
|---|---|---|
| Auth, workspace ownership and shell | Implemented and verified by code/tests | Runtime identity provider and deployment secret values not assessed |
| 16-stage workflow and policy gates | Implemented and verified by code | Full production execution of every stage not run in this assessment |
| CSV/PostgreSQL source flow | Implemented | Needs environment/source integration verification |
| Cloud connectors | Implemented modules/API contracts; not fully verified | Credentials, SDKs, network and provider behavior not confirmed |
| Document ingestion/claims | Implemented | Parser quality and all archive/folder edge cases not benchmarked |
| Ontology editing/version/review | Implemented | External reviewer/governance process is application-local |
| AI suggestions | Implemented but provider-dependent | Requires configured provider and representative data |
| Graph build/validation/snapshots | Implemented | Runtime scale, durability and external publication atomicity not verified |
| Exploration/intelligence | Implemented | Capability availability depends on graph metadata and UI route coverage |
| Copilot/GraphRAG | Implemented but not fully verified | Providers/models, latency, budgets and answer quality require runtime tests |
| Synchronization/reconciliation | Partially implemented | Dedicated services/endpoints exist; production reconciliation behavior not verified |
| Published Neo4j registry | Implemented but configuration-dependent | Requires Neo4j credentials and registry availability |
| Access control | Implemented owner/audit filtering | No evidence of fine-grained multi-role/RBAC beyond current-user ownership/reviewer fields |
| Industrial/predictive/optimization applications | Not confirmed / partially aligned | No dedicated product workflows or predictive models found in inspected implementation |

## 16. Known limitations and verification gaps

- This is a static repository assessment; no external LLM calls, source connections, Neo4j, cloud connector, production database, load test or full browser journey was run.
- Feature/configuration flags can change visible stages and business-question requirements; deployment values must be checked per environment.
- Some connector modules and generated OpenAPI types indicate support, but installed drivers, credentials, endpoint allowlists and provider behavior are not proof of operational availability.
- The convenience `scripts/run_pipeline.py` is not identical to the full UI-controlled lifecycle: it creates a default ontology and can skip AI suggestions.
- External publication and local checkpoint/repository state are separate systems; atomic cross-system rollback is not demonstrated.
- Document semantic extraction, entity resolution quality, conflict winner policies, temporal completeness and incremental synchronization need data-driven acceptance tests.
- AI answer correctness, hallucination resistance, token/cost optimization and fallback routing need provider-backed evaluation.
- No evidence was found for a general-purpose autonomous application generator, a predictive model training pipeline, or an industrial-specific genealogy template layer.

## 17. Relevant source and API references

### Frontend

- Routing and shell: `frontend/src/App.tsx`, `frontend/src/app/layout/AppShell.tsx`
- Stage catalogue/routes: `frontend/src/constants/stageNavigation.ts`, `frontend/src/constants/stages.constants.ts`
- Workspace UI: `frontend/src/features/overview/OverviewPage.tsx`, `WorkspaceOverview.tsx`, `workspacePresentation.tsx`
- Sources/metadata: `frontend/src/features/sources/SourcesPage.tsx`, `SourceAssets.tsx`, `DocumentSources.tsx`, `MetadataPage.tsx`
- Ontology/review: `frontend/src/features/ontology/OntologyPage.tsx`, `OntologyCanvas.tsx`, `ReviewPages.tsx`
- Build/storage: `frontend/src/features/build/BuildPage.tsx`, `BuildMonitor.tsx`, `StoragePage.tsx`
- Intelligence/insights: `frontend/src/features/query/ExplorerPage.tsx`, `GraphIntelligenceTools.tsx`, `GraphQuestions.tsx`, `BusinessInsightsPage.tsx`
- Audit: `frontend/src/features/audit/AuditLogPage.tsx`, `auditApi.ts`

### Backend and pipeline

- Router registration: `backend/app/main.py`
- Workflow/session APIs: `backend/app/api/sessions.py`, `backend/app/services/workflow.py`, `workflow_policy.py`
- Source/document APIs: `backend/app/api/sources.py`, `documents.py`; `services/source_connections.py`, `document_parser.py`, `documents.py`
- Ontology/build/graph APIs: `ontology.py`, `builds.py`, `graphs.py`, `graph_versions.py`
- Audit/investigation/synchronization: `audit.py`, `investigations.py`, `synchronization.py`, `repositories/audit.py`, `audit_capture.py`
- Copilot: `copilot.py`, `copilot_router.py`, `copilot_orchestration.py`, `copilot_tools.py`, `copilot_grounding.py`, `copilot_context.py`, `copilot_optimization.py`
- Pipeline catalogue/execution: `data_pipeline/src/kg_pipeline/core/context.py`, `pipeline.py`, `preprocessing/s02_connect.py`, `metadata_extractor/s03_schema_extraction.py`, `metadata_extractor/s04_schema_analysis.py`, `ontology_compiler/s05_manual_ontology.py` through `s09_ontology_repository.py`, `graph_builder/s10_build_plan.py`, `preprocessing/s11_extraction.py` through `s13_cleaning_er.py`, `graph_builder/s14_graph_builder.py` through `s16_graph_persistence.py`

### Confirmed API families

- Auth: `/api/v1/login`, `/api/v1/me`
- Workspace/stages: `/api/v1/stages`, `/api/v1/sessions`, `/api/v1/workspaces`, `/api/v1/workspaces/dashboard`, `/api/v1/workspaces/{session_id}/reopen`
- Sources: `/api/v1/sessions/{session_id}/sources/*`, `/api/v1/source-types`
- Build/stages: `/api/v1/sessions/{session_id}/builds/*`, `/builds/stages/{stage}`
- Graphs: `/api/v1/sessions/{session_id}/graphs/*`, including lineage, dependency traversal, impact analysis, snapshot compare, exports and publication paths
- Audit: `/api/v1/audit/events`, `/events/{event_id}`, `/summary`, `/options`, `/build-runs`, `/export/{format_name}`
- Copilot: `/api/v1/sessions/{session_id}/copilot/ask`, `/{conversation_id}`, `/{conversation_id}/reset`, `/{conversation_id}/export`

## Coverage summary

Inspected frontend routing/pages/components, backend router registration and API modules, workflow policy, all numbered pipeline stage modules, source/document/ontology/graph/Copilot/audit services, repositories, generated API route catalogue and Docker deployment configuration. Generated directories, virtual environments, caches and large source dumps were excluded. The report separates static implementation evidence from runtime/provider behavior that could not be confirmed.
