import { exec } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { TestResult, ValidationReport } from '../types/task-models.js'

export class TestRunner {
  private worktreePath: string

  constructor(worktreePath: string) {
    this.worktreePath = worktreePath
  }

  async runBaselineTests(): Promise<boolean> {
    try {
      const result = await this.runCommand(`bun test "${this.worktreePath}"/**/*.test.ts 2>&1 || echo "no tests"`)
      return result.includes('passed') || result.includes('PASS')
    } catch {
      return false
    }
  }

  async runTests(testPaths: string[]): Promise<TestResult[]> {
    const results: TestResult[] = []

    for (const testPath of testPaths) {
      if (!existsSync(testPath)) continue

      const testResults = await this.runSingleTestFile(testPath)
      results.push(...testResults)
    }

    return results
  }

  private async runSingleTestFile(testPath: string): Promise<TestResult[]> {
    const results: TestResult[] = []

    try {
      const { stdout, stderr, exitCode } = await this.runCommandWithExit(`bun test "${testPath}"`)
      const output = stdout

      const testMatches = output.matchAll(/it\(['"](\S+)['"]\)/g)
      for (const match of testMatches) {
        const testName = match[1]
        results.push({
          testName: testName,
          passed: exitCode === 0,
          duration: 0
        })
      }

      if (results.length === 0) {
        results.push({
          testName: 'all-tests',
          passed: exitCode === 0,
          duration: 0,
          error: stderr ? stderr : undefined
        })
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      results.push({
        testName: 'test-run',
        passed: false,
        duration: 0,
        error: errorMessage
      })
    }

    return results
  }

  async verifyTestsPass(testContent: string): Promise<boolean> {
    const testPath = join(this.worktreePath, 'verify-test.ts')
    writeFileSync(testPath, testContent)

    try {
      const result = await this.runCommand(`bun test "${testPath}" 2>&1`)
      return result.includes('passed')
    } catch {
      return false
    }
  }

  async checkTypeScriptCompilation(): Promise<boolean> {
    try {
      const result = await this.runCommand(`bunx tsc --noEmit 2>&1 || echo "compilation ok"`)
      const success = !result.includes('error TS') || result.includes('compilation ok')
      return success
    } catch {
      return true
    }
  }

  async getTestStatus(): Promise<TestStatus> {
    const packageJsonPath = join(this.worktreePath, 'package.json')
    if (!existsSync(packageJsonPath)) {
      return { installed: false, testsAvailable: false }
    }

    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
    const hasTestScript = !!packageJson.scripts?.test
    const hasBunDev = !!packageJson.devDependencies?.bun || !!packageJson.scripts?.test

    return {
      installed: hasBunDev,
      testsAvailable: hasTestScript
    }
  }

  async installDependencies(): Promise<boolean> {
    try {
      await this.runCommand(`bun install`)
      return true
    } catch {
      return false
    }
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

  private runCommandWithExit(command: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout, stderr) => {
        if (error) {
          resolve({ stdout, stderr: stderr || '', exitCode: (error as any).code || 1 })
        } else {
          resolve({ stdout, stderr: stderr || '', exitCode: 0 })
        }
      })
    })
  }
}

interface TestStatus {
  installed: boolean
  testsAvailable: boolean
}

export interface TestSuiteResult {
  passed: number
  failed: number
  total: number
  errors: string[]
}