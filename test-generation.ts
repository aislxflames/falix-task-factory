import { PatchGenerator } from './src/generation/patch-generator.js'
import { TestGenerator } from './src/generation/test-generator.js'
import type { TaskSpec } from './src/types/task-models.js'

async function test() {
  const spec: TaskSpec = {
    id: 'task-1',
    title: 'Test Task',
    description: 'Test task for validation',
    featureType: '-validation-rules',
    scope: ['packages/zod/src/index.ts'],
    constraints: ['Must compile'],
    acceptanceCriteria: ['All tests pass']
  }

  const patchGen = new PatchGenerator(spec)
  const testGen = new TestGenerator(spec)

  const patch = await patchGen.generatePatch('/tmp/test-feature.patch')
  const test = await testGen.generateTestSuite('/tmp/test-feature.test.ts')

  console.log('Patch length:', patch.length)
  console.log('Test length:', test.length)
  console.log('Patch sample:', patch.substring(0, 200))
}

test().catch(console.error)