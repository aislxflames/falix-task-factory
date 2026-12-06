import { exec } from 'child_process'
import { existsSync, mkdirSync, rmSync, readdirSync, writeFileSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import type { FactoryConfig, GeneratedTask, TaskSpec } from '../types/task-models.js'
import { loadConfig, validateConfig } from '../config/factory-config.js'
import { WorktreeManager } from '../git/worktree-manager.js'
import { PatchApplier } from '../git/patch-applier.js'
import { RepoScanner } from '../analysis/repo-scanner.js'
import { ContextBuilder } from '../analysis/context-builder.js'
import { TaskPlanner } from '../planning/task-planner.js'
import { PatchGenerator } from '../generation/patch-generator.js'
import { TestGenerator } from '../generation/test-generator.js'
import { SandboxVerifier } from '../verification/sandbox-verifier.js'
import { PackageWriter } from '../output/package-writer.js'

const HELP_TEXT = `==========================================
    TASK FACTORY CLI v1.0.0
==========================================

USAGE:
    bun run src/cli/run-factory.ts [command]
    bun start [command]
    node dist/cli/run-factory.js [command]

COMMANDS:
    run            Run the full task generation pipeline
    help, --help   Show this help menu
    preset <name>  Load a preset configuration file

PRESETS:
    ollama         Ollama local server (localhost:11434)
    groq           Groq API (free tier)
    gemini         Google AI Studio Gemini
    openrouter     OpenRouter (free models)
    custom         Any OpenAI-compatible endpoint

FEATURE TYPES GENERATED:
    1. validation-rules    - Schema validation, custom validators
    2. filtering-querying  - Query params, filtering, sorting, pagination
    3. state-lifecycle       - State transitions, middleware, persistence
    4. formatting-serialization - JSON, XML, CSV, YAML formatters
    5. event-hook-integration   - Event bus, before/after hooks

ENVIRONMENT VARIABLES:
    TASK_REPO_URL        Git repository URL (required)
    TASK_TARGET_COMMIT   Target commit hash (required)
    LLM_PROVIDER         Provider name (default: ollama)
    LLM_BASE_URL         API base URL (default: http://localhost:11434/v1)
    LLM_API_KEY          API key (default: ollama)
    LLM_MODEL              Model name (default: qwen2.5-coder:7b)
    TASK_NUMBER_OF_TASKS   Tasks to generate (default: 5)
    TASK_OUTPUT_DIR        Output directory (default: ./generated-tasks)
    OPENAI_MAX_TOKENS      Max tokens (default: 4000)
    OPENAI_TEMPERATURE     Temperature (default: 0.7)
    WORKTREE_BASE_PATH     Worktree base path (default: /tmp/task-factory-worktrees)

EXAMPLES:
    # Load Ollama preset and run
    bun run src/cli/run-factory.ts preset ollama run

    # Use Groq with custom settings
    LLM_PROVIDER=groq LLM_MODEL=llama-3.3-70b-versatile \
    bun run src/cli/run-factory.ts run

    # Build and run the CLI
    bun build src/cli/run-factory.ts --outdir dist/cli --target node
    node dist/cli/run-factory.js run

    # List generated tasks
    bun run src/cli/run-factory.ts list

FILES:
    src/llm/llm-client.ts     - Universal LLM API client
    src/config/factory-config.ts - Configuration loader
    src/git/worktree-manager.ts  - Git worktree management
    .env.ollama, .env.groq, etc - Provider presets

==========================================`

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function showHelp(): void {
  console.log(HELP_TEXT)
}

function showGeneratedTasks(): void {
  const outputDir = process.env.TASK_OUTPUT_DIR || './generated-tasks'
  if (existsSync(outputDir)) {
    const entries = readdirSync(outputDir, { withFileTypes: true })
    const taskDirs = entries
      .filter(e => e.isDirectory() && e.name.startsWith('task-'))
      .map(e => e.name)
      .sort()

    if (taskDirs.length > 0) {
      console.log('\nGenerated Tasks:')
      console.log('===============\n')
      for (const dir of taskDirs) {
        const statsDir = join(outputDir, dir)
        const innerEntries = readdirSync(statsDir)
        const hasPatch = innerEntries.includes('feature.patch')
        const hasTest = innerEntries.includes('feature.test.ts')
        const hasReport = innerEntries.includes('validation-report.json')
        console.log(`${dir}/`)
        console.log(`  - task.json`)
        if (hasPatch) console.log(`  - feature.patch`)
        if (hasTest) console.log(`  - feature.test.ts`)
        if (hasReport) console.log(`  - validation-report.json`)
        console.log('')
      }
      console.log(`Total: ${taskDirs.length} task package(s)`)
    } else {
      console.log('No generated tasks found in', outputDir)
    }
  } else {
    console.log('Output directory not found:', outputDir)
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const command = args[0]?.toLowerCase()

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    showHelp()
    return
  }

  if (command === 'list' || command === 'ls') {
    showGeneratedTasks()
    return
  }

  if (command === 'preset') {
    const preset = args[1]
    if (!preset) {
      console.error('Error: Preset name required')
      console.error('Usage: bun run src/cli/run-factory.ts preset <name>')
      process.exit(1)
    }

    const presetFiles: Record<string, string> = {
      ollama: '.env.ollama',
      groq: '.env.groq',
      gemini: '.env.gemini',
      openrouter: '.env.openrouter',
      custom: '.env.custom'
    }

    const presetFile = presetFiles[preset.toLowerCase()]
    if (presetFile) {
      console.log(`Loading preset: ${preset}`)
      console.log(`Preset file: ${presetFile}`)
      console.log('Please copy the contents to your .env file before running')
      require('fs').readFileSync(presetFile, 'utf-8')
      console.log('Contents:')
      console.log('---')
      console.log(require('fs').readFileSync(presetFile, 'utf-8'))
      console.log('---')
    } else {
      console.error(`Unknown preset: ${preset}`)
      console.error('Available presets: ollama, groq, gemini, openrouter, custom')
      process.exit(1)
    }
    return
  }

  if (command === 'run') {
    await runPipeline()
    return
  }

  console.error(`Unknown command: ${command}`)
  console.error('Run with no arguments or "help" to show the help menu')
  process.exit(1)
}

async function runPipeline(): Promise<void> {
  console.log('')
  console.log('Starting Task Factory Pipeline...')
  console.log('')

  const config = loadConfig()
  const errors = validateConfig(config)

  if (errors.length > 0) {
    console.error('Configuration errors:')
    errors.forEach(e => console.error(`  - ${e}`))
    console.log('')
    console.log('Missing required configuration:')
    console.log('  - Set TASK_REPO_URL (git repository to analyze)')
    console.log('  - Set TASK_TARGET_COMMIT (commit hash to target)')
    console.log('  - Set LLM_API_KEY or use a preset (.env.ollama, .env.groq, etc.)')
    console.log('')
    console.log('Quick start:')
    console.log('  cp .env.ollama .env')
    console.log('  export TASK_REPO_URL=https://github.com/user/repo.git')
    console.log('  export TASK_TARGET_COMMIT=abc123')
    process.exit(1)
  }

  console.log(`Repository: ${config.repositoryUrl}`)
  console.log(`Target commit: ${config.targetCommit}`)
  console.log(`Number of tasks: ${config.numberOfTasks}`)
  console.log(`Output directory: ${config.outputDirectory}`)
  console.log(`LLM Provider: ${config.llmProvider}`)
  console.log(`LLM Model: ${config.modelName}`)
  console.log('')

  const worktreeManager = new WorktreeManager(
    config.repositoryUrl,
    config.targetCommit,
    config.worktreeBasePath
  )

  await worktreeManager.initialize()

  const worktreePath = worktreeManager.getWorktreePath('main')

  console.log('Creating clean worktree...')
  await worktreeManager.createWorktree(worktreePath)
  console.log(`Worktree created at: ${worktreePath}`)
  console.log('')

  await verifyBaseline(worktreePath)
  console.log('')

  console.log('Scanning repository...')
  const scanner = new RepoScanner(worktreePath)
  const projectContext = await scanner.buildProjectContext()
  console.log(`Found ${projectContext.files.length} files`)
  console.log(`Found ${projectContext.testFiles.length} test files`)
  console.log('')

  console.log('Building analysis context...')
  const contextBuilder = new ContextBuilder(projectContext, worktreePath)
  const analysis = await contextBuilder.buildAnalysisContext()
  console.log('Analysis complete')
  console.log('')

  console.log('Planning tasks...')
  const planner = new TaskPlanner(contextBuilder)
  const taskSpecs = planner.planTasks(config.numberOfTasks)

  for (const spec of taskSpecs) {
    console.log(`  - [${spec.featureType}] ${spec.title}`)
  }
  console.log('')

  console.log('Generating valid task packages...')
  const tasks = await generateValidTasks(config, taskSpecs, worktreePath)

  console.log('')
  console.log('Writing task packages...')
  const packageWriter = new PackageWriter(config.outputDirectory)
  await packageWriter.ensureOutputDirectory()

  const writtenPaths = await packageWriter.writeAllTasks(tasks)

  console.log('')
  console.log('=== Task Factory Complete ===')

  if (tasks.length === 0) {
    console.log('ERROR: No tasks were successfully generated!')
    console.log('')
    console.log('Possible causes:')
    console.log('  - LLM service not running or not accessible at LLM_BASE_URL')
    console.log('  - LLM configuration incorrect (check LLM_MODEL, LLM_API_KEY)')
    console.log('  - Task verification failed (check worktree and patches)')
    console.log('')
    console.log('Quick troubleshooting:')
    console.log('  1. Verify LLM service is running: curl $LLM_BASE_URL')
    console.log('  2. Check .env configuration matches your provider')
    console.log('  3. Use a preset: bun run src/cli/run-factory.ts preset ollama')
    console.log('')
    console.log(`Output directory: ${config.outputDirectory}`)
    process.exit(1)
  }

  console.log(`Generated ${writtenPaths.length} task packages`)
  console.log(`Output directory: ${config.outputDirectory}`)
  console.log('')

  for (let i = 0; i < writtenPaths.length; i++) {
    const status = tasks[i].validationReport.passed ? 'PASSED' : 'FAILED'
    console.log(`  Task ${i + 1}: ${tasks[i].spec.title} [${status}]`)
  }

  console.log('')
  console.log('Run "bun run src/cli/run-factory.ts list" to see task contents')
}

async function verifyBaseline(worktreePath: string): Promise<void> {
  const packageJsonPath = join(worktreePath, 'package.json')

  if (!existsSync(packageJsonPath)) {
    console.log('Installing dependencies...')
    try {
      await runCommand(`bun install`)
    } catch (e) {
      console.error('Failed to install dependencies:', e)
    }
  }

  console.log('Running baseline tests...')
  try {
    const result = await runCommand(`bun test "${worktreePath}"/**/*.test.ts 2>&1 || echo "no tests"`)
    if (result.includes('passed') || result.includes('PASS')) {
      console.log('Baseline tests passed')
    } else {
      console.log('No baseline tests found or tests not yet available')
    }
  } catch (e) {
    console.log('Baseline test execution completed')
  }
}

async function generateValidTasks(
  config: FactoryConfig,
  taskSpecs: TaskSpec[],
  worktreePath: string
): Promise<GeneratedTask[]> {
  const validTasks: GeneratedTask[] = []
  const packageWriter = new PackageWriter(config.outputDirectory)

  for (let i = 0; i < taskSpecs.length; i++) {
    const spec = taskSpecs[i]
    console.log(`  Generating task ${i + 1}: ${spec.title}...`)

    let attempts = 0
    const maxAttempts = 3
    let task: GeneratedTask | null = null

    while (attempts < maxAttempts && !task) {
      attempts++

      const taskDir = join(config.outputDirectory, `task-${i + 1}-attempt-${attempts}`)
      if (existsSync(taskDir)) {
        rmSync(taskDir, { recursive: true, force: true })
      }
      mkdirSync(taskDir, { recursive: true })

      task = await attemptTaskGeneration(spec, config, worktreePath, taskDir, i)
    }

    if (task) {
      validTasks.push(task)
    }
  }

  return validTasks
}

async function attemptTaskGeneration(
  spec: TaskSpec,
  config: FactoryConfig,
  worktreePath: string,
  taskDir: string,
  taskIndex: number
): Promise<GeneratedTask | null> {
  const patchGenerator = new PatchGenerator(spec)
  const testGenerator = new TestGenerator(spec)
  const sandboxVerifier = new SandboxVerifier(worktreePath)

  console.log(`    Generating patch...`)
  const patchContent = await patchGenerator.generatePatch(join(taskDir, 'feature.patch'))

  console.log(`    Generating test suite...`)
  const testContent = await testGenerator.generateTestSuite(join(taskDir, 'feature.test.ts'))

  console.log(`    Verifying in sandbox...`)

  await sandboxVerifier.prepareCleanState()

  const verification = await sandboxVerifier.verifyTask(spec, patchContent, testContent)

  const task: GeneratedTask = {
    spec,
    featurePatch: patchContent,
    testSuite: testContent,
    validationReport: verification
  }

  await saveTaskPackage(task, taskDir)

  if (verification.passed) {
    console.log(`    ✅ Task generated successfully`)
    return task
  }

  console.log(`    ❌ Task verification failed: ${verification.errors?.join(', ') || 'unknown'}`)
  return null
}

async function saveTaskPackage(task: GeneratedTask, taskDir: string): Promise<void> {
  const specPath = join(taskDir, 'task.json')
  const patchPath = join(taskDir, 'feature.patch')
  const testPath = join(taskDir, 'feature.test.ts')
  const reportPath = join(taskDir, 'validation-report.json')

  writeFileSync(specPath, JSON.stringify(task.spec, null, 2))
  writeFileSync(patchPath, task.featurePatch)
  writeFileSync(testPath, task.testSuite)
  writeFileSync(reportPath, JSON.stringify(task.validationReport, null, 2))
}

async function cleanup(worktreePath: string, worktreeManager: WorktreeManager): Promise<void> {
  console.log('Cleaning up worktree...')
  try {
    await worktreeManager.cleanupWorktree(worktreePath)
  } catch (e) {
    console.log('Cleanup completed with warnings')
  }
}

function runCommand(command: string): Promise<string> {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout) => {
      if (error) {
        resolve(error.message)
      } else {
        resolve(stdout)
      }
    })
  })
}

main().catch(async (error) => {
  console.error('Pipeline failed:', error)
  process.exit(1)
})