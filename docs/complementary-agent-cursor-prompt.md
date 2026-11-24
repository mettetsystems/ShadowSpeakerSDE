# Cursor kickoff: complementary local writing agent

Paste this entire document into a **new empty Cursor project** (sibling of ShadowSpeakerSDE, not inside it). Instruct the agent: implement this repo from scratch. Do not modify ShadowSpeakerSDE.

---

You are scaffolding **ShadowSpeakerWriter**: a local, GPU-containerized writing agent that turns ShadowSpeakerSDE **agent writing packs** into chapter drafts. Quality over speed. Narrative consistency is the product. The agent may take as long as it needs.

This is **not** a generic chatbot wrapper. It is a sequential chapter writer with RAG, a consistency critique loop, and per-chapter PDF artifacts on a local drive.

## Product goal

- Ingest exported ShadowSpeakerSDE packs from a bind-mounted directory.
- RAG-index **all** loaded packs (story facts vs writing style in separate tables).
- Draft **exactly one chapter at a time, in order**.
- Use the current chapter pack as the primary brief; retrieve prior packs / continuity as context.
- After each chapter, store a PDF (and markdown sidecar + continuity JSON) on a local volume.
- Optionally PATCH drafts back to a running ShadowSpeakerSDE API. PDF is always required.

## Non-goals

- Do not rewrite, vendor, or import ShadowSpeakerSDE source.
- Do not call cloud model APIs (OpenAI, Anthropic, Gemini, etc.). Local GGUF only.
- Do not generate the whole novel in one shot.
- Do not put full prior chapter drafts in the main prompt. Retrieve excerpts the same way SDE exposes **Prior Continuity** (summaries first).
- Do not require a live ShadowSpeakerSDE process to generate PDFs.

## Companion app (read-only contract)

ShadowSpeakerSDE is a local-first Story Development Environment. Default ports: API `17325`, UI `17326`. It plans chapters/blocks and **exports** material. It does not generate novels.

### Export files you must accept

| Kind | Filename pattern | Role |
|------|------------------|------|
| Agent writing pack (required) | `{project_id}-agent-writing-pack.md` | Primary input. Sequential chapter generation. |
| Story JSON (optional) | `{project_id}-story.json` | Lossless dump. Use for pacing/suspense if present; not in the pack brief. |
| Writing style (optional) | `{project_id}-writing-style.md` | Voice only. Index separately from story facts. |
| Story markdown (optional) | `{project_id}-story.md` | Human outline. Do not treat as the agent contract. |

SDE endpoints (if `SHADOWSPEAKER_API` is set, e.g. `http://127.0.0.1:17325`):

- `GET /projects/{project_id}/export/agent-pack`
- `GET /projects/{project_id}/export/json`
- `GET /projects/{project_id}/export/writing-style`
- `PATCH /projects/{project_id}/chapters/{chapter_id}` with JSON `{ "draft_prose": "...", "continuity_summary": "..." }`

`chapter_id` is the backtick id on the chapter heading, not the 1-based index.

## Agent pack Markdown contract (parse this; do not invent a schema)

Built by SDE `export_agent_writing_pack()`. Exact heading text:

```
# Agent Writing Pack — {project.name}

## Usage
- Write exactly one chapter pack at a time, in order.
- Treat Global Continuity and prior continuity summaries as hard constraints.
- After writing chapter N, update that chapter's Draft Prose and Continuity Summary in the project; do not invent contradicting canon.

## Global Continuity

### Writing Style
### Narrative Defaults
### Review Warnings          (optional)
### Plots and Subplots
#### Plot: {name}
#### Subplot: {name}
### Story Canon              (all blocks with content, grouped by type)
### Cross-Chapter Block Links

## Chapter Packs

### Chapter {n}: {title}: {subtitle}  `{chapter.id}`

#### Brief
- Timescale: `{minutes|hours|days|weeks|months|years|decades|centuries|millennia|eons}`
- Effective POV: `{first_person|second_person|third_limited|third_omniscient|multiple|unreliable_narrator|stream_of_consciousness|free_indirect_discourse}`
- Associated subplots: …   (optional)

#### Writing Texture
Density budget for a ~3000–4000 word chapter (`{total} / 160` points assigned).
Techniques (each 0–160, sum ≤ 160):
  rule_of_three, emotional_flatlining, metaphor_stacking, list_rhythm_stacking,
  subject_x_vs_subject_y, metaphor_with_personification, clean_pivot_sentences,
  over_dramatic_metaphor, emotional_shorthand_stacking
If total is 0: keep literary flourishes restrained.

#### Local Blocks
##### {Type}: {title}     (setting, character, dialogue, group, special item, vehicle, tool, prose builder)

#### Prior Continuity
Earlier chapters' continuity_summary only — never their full drafts.
First chapter: `_None yet — this is the first chapter._`

#### Current Continuity Summary
#### Current Draft
#### Agent Task
Produce or revise draft prose for this chapter only, consistent with Global Continuity and Prior Continuity. Then write or update the continuity summary with irreversible facts later chapters must honor.
```

Chapter heading regex you must implement:

```
^### Chapter (\d+): (.+?)\s+`([^`]+)`\s*$
```

Group 1 = 1-based order `n`. Group 3 = stable `chapter.id` (use this in filenames and PATCH URLs). Sort chapters by `n`, not by title.

**Story Canon** is project-wide blocks with content. **Local Blocks** are only that chapter’s `block_ids` in order. Both matter: canon is constraint; local blocks are what this chapter must dramatize.

If `{project_id}-story.json` is present, you may also read `chapters[].pacing_devices`, `pacing_devices_custom`, `syntactic_pacing_notes`, `suspense_mechanisms`, `suspense_custom`. Those fields are **not** in the agent-pack chapter brief.

SDE field names to keep in your own JSON sidecars:

- `chapter.id`, `chapter.order` (0-based in JSON; pack heading is 1-based)
- `draft_prose`, `continuity_summary`
- Writing texture budget: **160**

## Architecture

```
packs volume  →  ingest/chunk  →  LanceDB story_context
                               →  LanceDB writing_style
                                      ↓
current chapter pack + RAG hits + llama.cpp  →  multi-pass draft
                                      ↓
                         WeasyPrint PDF + .md + continuity.json
                                      ↓
                         re-index continuity before chapter N+1
```

### Required open-source stack

Do not substitute closed APIs. If you swap a library, keep it local, file-based or in-process, and GPU-portable.

| Layer | Choice | Why |
|-------|--------|-----|
| Inference | [llama.cpp](https://github.com/ggerganov/llama.cpp) CUDA server, GGUF | Portable Turing (2070 Super, SM 7.5) through Blackwell (5090). |
| Embeddings | `BAAI/bge-small-en-v1.5` via sentence-transformers | Small, good retrieval; CPU is acceptable. |
| RAG | [LanceDB](https://lancedb.github.io/lancedb/) on a volume | No extra DB process. Two tables: `story_context`, `writing_style`. |
| PDF | WeasyPrint from Markdown | Local HTML→PDF. |
| Orchestration | Python CLI + optional FastAPI status UI | `compose.yaml` + NVIDIA Container Toolkit. |

Build llama.cpp with:

```
CMAKE_CUDA_ARCHITECTURES=75;80;86;89;90;100;120
```

Quality settings (not speed): low temperature (≈0.4–0.7), enough output tokens for a 3k–4k word chapter, multi-pass critique. No aggressive batching, speculative decoding, or “fast” presets that trade consistency.

### GPU profiles (auto-detect VRAM)

Query NVIDIA VRAM at startup (`nvidia-smi` or CUDA). Pick GGUF size + context. Document the mapping in README. Default models should be downloadable GGUF (e.g. Llama 3.1 / Mistral / Qwen instruct variants — pick one family and pin versions).

| VRAM | Example card | Model | Context | Embeddings |
|------|--------------|-------|---------|------------|
| ~8GB | 2070 Super | 8B–14B Q4_K_M | 8k–16k | CPU |
| ~12–16GB | 3060 12GB, 4070 | 14B–32B Q4/Q5 | 16k–32k | CPU unless spare VRAM |
| ~24GB+ | 3090, 4090 | 32B–70B Q4 | 32k+ | GPU if it fits |
| ~32GB | 5090 | 70B Q4 or 32B Q8 | long context | GPU |

Fail clearly if there is no NVIDIA GPU or the chosen GGUF does not fit. Prefer a smaller quant that fits over OOM.

### Host install (same Compose file)

**Fedora:** Docker or Podman + NVIDIA Container Toolkit / CDI. Bind-mount packs, artifacts, models, index.

**Windows:** WSL2 + Docker Desktop with GPU passthrough. Native Windows containers cannot run this CUDA stack. Document that explicitly.

Volumes:

| Host (example) | Container |
|----------------|-----------|
| `./packs` | `/packs` |
| `./artifacts` | `/artifacts` |
| `./models` | `/models` (GGUF cache) |
| `./index` | `/index` (LanceDB) |

## Repo layout to scaffold

```
ShadowSpeakerWriter/
  README.md                 # Fedora + Windows/WSL GPU install, make/compose, workflow
  compose.yaml
  Dockerfile                # CUDA base, llama.cpp built for SM 75–120, Python app
  pyproject.toml
  Makefile                  # build, pull-model, ingest, write, test
  src/shadowspeaker_writer/
    ingest/                 # parse packs, json, style md
    rag/                    # LanceDB tables, chunk, retrieve
    generate/               # chapter loop, prompts, critique pass
    pdf/                    # markdown → WeasyPrint
    gpu/                    # VRAM probe, profile → model/ctx
    api/                    # optional PATCH to SDE; optional status server
  tests/
    fixtures/               # minimal agent-writing-pack.md
    test_parse_pack.py
    test_chapter_order.py
    test_vram_profile.py
    test_pdf_artifact.py
  packs/                    # gitkeep; user drops exports here
  artifacts/
  models/
  index/
```

CLI (or Make targets) at minimum:

```
writer ingest /packs
writer write --project <id>            # all remaining chapters in order
writer write --project <id> --chapter <n-or-id>
writer status
```

## Generation loop (must match SDE)

1. Load every `*-agent-writing-pack.md` from `/packs`, plus optional `*-story.json` and `*-writing-style.md`. Derive `project_id` from the filename prefix before `-agent-writing-pack.md`.
2. Chunk and index:
   - `writing_style` table: Global Continuity → Writing Style, plus `*-writing-style.md` if present.
   - `story_context` table: Narrative Defaults, plots/subplots, Story Canon, links, each chapter Brief / Texture / Local Blocks / Prior Continuity / Current Continuity / Current Draft (draft chunks tagged, not dumped wholesale into later prompts).
   - Metadata on every chunk: `project_id`, `kind`, `chapter_id` (nullable), `order` (nullable).
3. For chapter N in pack order:
   - **Refuse** to write N if N>1 and chapter N−1 has no continuity summary in the index/artifacts (empty `_Not recorded yet._` / `_No continuity summary recorded._` does not count). Chapter 1 may proceed.
   - **Always in the prompt:** this chapter’s full pack section (Brief through Agent Task) + a compact Global Continuity digest.
   - **RAG retrieve:** story facts + chapters `1..N-1` continuity (and only relevant draft excerpts) for entities in this chapter’s local blocks; style snippets from the style index.
   - **Multi-pass, quality over speed:**
     1. Outline the chapter against local blocks and texture budget.
     2. Full draft (~3000–4000 words unless the brief implies otherwise). Honor Effective POV and timescale. Do not contradict Global Continuity or prior summaries.
     3. Consistency critique: retrieve canon again; list contradictions; revise.
     4. Write `continuity_summary`: irreversible facts later chapters must honor (deaths, revelations, location changes, promises, identity facts). Not a recap of every scene.
   - If Current Draft already has prose, **revise** it rather than ignoring it, unless it contradicts canon — then repair and note the repair in continuity.
4. Write artifacts:
   - `/artifacts/{project_id}/chapter-{n:02d}-{chapter_id}.pdf`
   - same stem `.md` (the prose)
   - `/artifacts/{project_id}/chapter-{n:02d}-{chapter_id}.continuity.json` with `{ "chapter_id", "order", "title", "continuity_summary", "word_count" }`
   PDF header: project name, chapter index, title, chapter id.
5. Re-index the new continuity (+ draft excerpts) **before** starting N+1.
6. If `SHADOWSPEAKER_API` is set, `PATCH /projects/{project_id}/chapters/{chapter_id}` with `draft_prose` and `continuity_summary`. Failure of PATCH must not delete the PDF.

## Prompts (implement as versioned templates)

System constraints:

- You are drafting literary prose for one chapter only.
- Treat listed canon, style, and prior continuity as hard constraints.
- Do not invent named characters, places, or plot turns that contradict Story Canon.
- Do not skip or reorder local blocks that the chapter pack requires on-page.
- Match Effective POV. Do not convert timescale.

Critique pass must output contradictions as a structured list, then a revised draft. If none, say so and keep the draft.

## Acceptance tests (must pass)

Include a fixture pack with two chapters. Chapter 1 has no prior continuity. Chapter 2’s Prior Continuity is empty in the fixture.

1. **Parse:** extract project title, two `chapter.id`s, 1-based indexes, Brief timescale, Agent Task text.
2. **Order gate:** `write --chapter 2` fails until chapter 1 continuity exists in artifacts/index; after a fake chapter-1 continuity file is present, chapter 2 is allowed.
3. **VRAM profile:** mock 8GB → 8B–14B Q4 class; mock 32GB → 70B Q4 or 32B Q8 class. Never select a 70B Q8 on 8GB.
4. **PDF artifact:** given canned draft markdown, WeasyPrint writes `chapter-01-{id}.pdf` under `/artifacts/{project_id}/` (test can run without GPU).
5. **Index split:** writing-style chunks go to `writing_style`; Story Canon chunks go to `story_context`.

GPU integration tests are optional and skipped when `nvidia-smi` is missing.

## README must document

1. Fedora: NVIDIA drivers, Container Toolkit, `docker compose up --build` (or podman equivalent).
2. Windows: WSL2 + Docker Desktop GPU; do not use Windows containers.
3. Drop SDE exports into `./packs`, run ingest, run write. Artifacts appear in `./artifacts`.
4. Quality-over-speed: generation can take a long time; that is expected.
5. Optional `SHADOWSPEAKER_API` write-back.
6. How VRAM profiles pick models and where GGUFs are stored.

## Implementation order

1. Pack parser + fixture tests.
2. Chapter-order gate + artifact paths.
3. LanceDB ingest/retrieve + index-split tests.
4. VRAM profiler + llama.cpp client (stubbable for tests).
5. Multi-pass generate loop.
6. WeasyPrint PDF.
7. Dockerfile + compose.yaml + README for Fedora and Windows/WSL.
8. Optional SDE PATCH client.

Start implementing now. Keep the writer repo independent of ShadowSpeakerSDE. Match the pack headings and field names above exactly.
