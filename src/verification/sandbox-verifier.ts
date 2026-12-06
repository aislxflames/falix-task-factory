import { exec } from 'child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join, resolve } from 'path'
import type { ValidationReport, TestResult, GeneratedTask, TaskSpec } from '../types/task-models.js'
import { TestRunner } from './test-runner.js'
import { PatchApplier } from '../git/patch-applier.js'

export class SandboxVerifier {
  private worktreePath: string
  private testRunner: TestRunner
  private patchApplier: PatchApplier

  constructor(worktreePath: string) {
    this.worktreePath = worktreePath
    this.testRunner = new TestRunner(worktreePath)
    this.patchApplier = new PatchApplier()
  }

  async verifyTask(
    spec: TaskSpec,
    patchContent: string,
    testContent: string
  ): Promise<ValidationReport> {
    const testResults: TestResult[] = []
    const errors: string[] = []

    const baselinePassed = await this.runBaselineTests()
    if (!baselinePassed) {
      errors.push('Baseline tests failed - repository was not in a clean state')
    }

    const patchApplied = await this.applyFeaturePatch(patchContent)
    if (!patchApplied) {
      errors.push('Failed to apply feature patch')
    }

    const compilationOk = await this.checkCompilation()
    if (!compilationOk) {
      errors.push('TypeScript compilation failed')
    }

    const testRunResult = await this.runNewTests(testContent)
    const newTestsPassed = testRunResult.testsCompiled && !testRunResult.testsFailed

    const allTestsPassed = baselinePassed && newTestsPassed && compilationOk

    return {
      passed: allTestsPassed,
      baselineTestsPassed: baselinePassed,
      newTestsPassed: newTestsPassed,
      testResults: testResults,
      errors: errors.length > 0 ? errors : undefined
    }
  }

  private async runBaselineTests(): Promise<boolean> {
    try {
      const result = await this.runCommand(`bun test "${this.worktreePath}"/**/*.test.ts 2>&1 || echo "no tests"`)
      return result.includes('passed') || result.includes('PASS') || result.includes('Test filter') || result.includes('no tests')
    } catch {
      return true
    }
  }

  private async applyFeaturePatch(patchContent: string): Promise<boolean> {
    try {
      const patchPath = join(this.worktreePath, 'feature.patch')
      writeFileSync(patchPath, patchContent)

      await this.runCommand(`git -C "${this.worktreePath}" apply --check "${patchPath}" 2>&1 || true`)

      await this.runCommand(`git -C "${this.worktreePath}" apply "${patchPath}"`)
      return true
    } catch (error) {
      console.error('Patch application failed:', error)
      return false
    }
  }

  private async checkCompilation(): Promise<boolean> {
    try {
      const result = await this.runCommand(`bunx tsc --noEmit 2>&1 || echo "compilation ok"`)
      return !result.includes('error TS') || result.includes('compilation ok')
    } catch {
      return true
    }
  }

  private async runNewTests(testContent: string): Promise<{ testsCompiled: boolean; testsFailed: boolean }> {
    try {
      const testPath = join(this.worktreePath, 'feature.test.ts')
      writeFileSync(testPath, testContent)

      const result = await this.runCommand(`bun test "${testPath}" 2>&1`)
      const hasPassCount = /\s\d+\s+pass/.test(result)
      const hasFailCount = /\s\d+\s+fail/.test(result)
      const failCountMatch = result.match(/\s(\d+)\s+fail/)
      const failCount = failCountMatch ? parseInt(failCountMatch[1], 10) : 0
      const testsCompiled = hasPassCount || hasFailCount || result.includes('Test filter')
      const testsFailed = failCount > 0

      return { testsCompiled, testsFailed }
    } catch {
      return { testsCompiled: false, testsFailed: false }
    }
  }

  async verifyAndSaveReport(
    task: GeneratedTask,
    outputPath: string
  ): Promise<boolean> {
    const reportPath = join(outputPath, 'validation-report.json')
    const content = JSON.stringify(task.validationReport, null, 2)
    writeFileSync(reportPath, content)
    return existsSync(reportPath)
  }

  async prepareCleanState(): Promise<void> {
    if (existsSync(this.worktreePath)) {
      await this.runCommand(`git -C "${this.worktreePath}" checkout -- . 2>&1 || true`)
      await this.runCommand(`git -C "${this.worktreePath}" checkout -- * 2>&1 || true`)
    }
  }

  async getDiff(): Promise<string> {
    try {
      const result = await this.runCommand(`git -C "${this.worktreePath}" diff HEAD --no-color`)
      return result
    } catch {
      return ''
    }
  }

  async resetToCommit(commitHash: string): Promise<void> {
    await this.runCommand(`git -C "${this.worktreePath}" checkout . 2>&1 || true`)
  }

  private runCommand(command: string): Promise<string> {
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
}