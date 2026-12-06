import { RepoScanner } from './src/analysis/repo-scanner.js'
import { ContextBuilder } from './src/analysis/context-builder.js'
import { TaskPlanner } from './src/planning/task-planner.js'
import { PatchGenerator } from './src/generation/patch-generator.js'
import { TestGenerator } from './src/generation/test-generator.js'
import { SandboxVerifier } from './src/verification/sandbox-verifier.js'

const worktreePath = '/tmp/task-factory-worktrees/main'

async function test() {
  const scanner = new RepoScanner(worktreePath)
  const ctx = await scanner.buildProjectContext()

  console.log('Files found:', ctx.files.length)

  const builder = new ContextBuilder(ctx, worktreePath)
  const opportunities = builder.identifyFeatureOpportunities()
  console.log('Opportunities found:', opportunities.length)

  const planner = new TaskPlanner(builder)
  const taskSpecs = planner.planTasks(3)
  console.log('Tasks planned:', taskSpecs.length)

  if (taskSpecs.length === 0) {
    console.log('No tasks to verify')
    return
  }

  const verifier = new SandboxVerifier(worktreePath)

  for (let i = 0; i < taskSpecs.length; i++) {
    const spec = taskSpecs[i]
    console.log(`\nTrying to verify task ${i + 1}: ${spec.title}`)

    const patchGen = new PatchGenerator(spec)
    const testGen = new TestGenerator(spec)

    const patchPath = `/tmp/task-${i + 1}-feature.patch`
    const testPath = `/tmp/task-${i + 1}-feature.test.ts`

    const patch = await patchGen.generatePatch(patchPath)
    const test = await testGen.generateTestSuite(testPath)

    console.log('Patch length:', patch.length)
    console.log('Test length:', test.length)

    const report = await verifier.verifyTask(spec, patch, test)
    console.log('Verification passed:', report.passed)
    console.log('Errors:', report.errors)
  }
}

test().catch(console.error)