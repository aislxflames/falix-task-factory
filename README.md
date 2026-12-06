# Task Factory Pipeline

A TypeScript CLI pipeline using Bun for automated feature task generation from Git repositories.

## Overview

This pipeline generates 5 substantively different task packages from a target repository commit. Each task includes:
- Feature patch demonstrating a new implementation
- Test suite validating the feature
- Validation report confirming the feature works

## Feature Types

1. **Validation Rules** - Schema-based validation, custom validators, error handling
2. **Filtering and Querying** - Query parameters, filtering logic, sorting, pagination
3. **State Lifecycle** - State transitions, middleware, persistence hooks
4. **Formatting and Serialization** - Multiple output formats, formatters, serializers
5. **Event Hook Integration** - Event bus, before/after hooks, async handling

## Usage

```bash
# Build the pipeline
bun build src/cli/run-factory.ts --outdir dist/cli --target node

# Run with environment configuration (copy from .env.example or use preset files)
cp .env.ollama .env
# or cp .env.groq .env, etc.
bun run src/cli/run-factory.ts
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `TASK_REPO_URL` | Yes | - | Git repository URL to analyze |
| `TASK_TARGET_COMMIT` | Yes | - | Target commit hash for worktree |
| `LLM_PROVIDER` | No | `ollama` | LLM provider name |
| `LLM_BASE_URL` | No | `http://localhost:11434/v1` | Base URL for LLM API |
| `LLM_API_KEY` | No | `ollama` | API key (optional for local) |
| `LLM_MODEL` | No | `qwen2.5-coder:7b` | Model to use |
| `TASK_NUMBER_OF_TASKS` | No | 5 | Number of tasks to generate |
| `TASK_OUTPUT_DIR` | No | `./generated-tasks` | Output directory for generated tasks |
| `OPENAI_MAX_TOKENS` | No | 4000 | Max tokens for LLM responses |
| `OPENAI_TEMPERATURE` | No | 0.7 | LLM temperature parameter |
| `WORKTREE_BASE_PATH` | No | `/tmp/task-factory-worktrees` | Base path for git worktrees |

## Provider Presets

The following preset files are available:

- `.env.ollama` - Ollama local server (localhost:11434)
- `.env.groq` - Groq API (free tier)
- `.env.gemini` - Google AI Studio Gemini
- `.env.openrouter` - OpenRouter (free models)
- `.env.custom` - Any OpenAI-compatible endpoint

## Output Structure

```
generated-tasks/
├── SUMMARY.md
├── task-1/
│   ├── task.json
│   ├── feature.patch
│   ├── feature.test.ts
│   └── validation-report.json
├── task-2/
│   └── ...
└── task-5/
    └── ...
```

## Architecture

The pipeline consists of these modules:

- **CLI Entry** (`src/cli/run-factory.ts`) - Main orchestration
- **LLM Client** (`src/llm/llm-client.ts`) - Universal LLM API layer
- **Worktree Manager** (`src/git/worktree-manager.ts`) - Isolated git environments
- **Repo Scanner** (`src/analysis/repo-scanner.ts`) - Code analysis
- **Context Builder** (`src/analysis/context-builder.ts`) - Build analysis context
- **Task Planner** (`src/planning/task-planner.ts`) - Generate task specifications
- **Patch Generator** (`src/generation/patch-generator.ts`) - Create feature patches
- **Test Generator** (`src/generation/test-generator.ts`) - Generate test suites
- **Sandbox Verifier** (`src/verification/sandbox-verifier.ts`) - Validate tasks
- **Package Writer** (`src/output/package-writer.ts`) - Write output files

## Requirements

- Bun runtime (`bun`)
- Node.js
- Git
- TypeScript

## Building

```bash
# Development: run directly
bun run src/cli/run-factory.ts

# Production: build standalone executable
bun build src/cli/run-factory.ts --outdir dist/cli --target node
```

## Notes

- No external dependencies required - uses native Node.js `fetch`
- Works with any OpenAI-compatible LLM API
- Supports local models (Ollama, LM Studio) with no API key
- Exponential backoff for rate limiting (429) and transient errors (503)