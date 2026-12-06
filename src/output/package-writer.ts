import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join, resolve } from 'path'
import type { GeneratedTask, TaskSpec, ValidationReport } from '../types/task-models.js'

export class PackageWriter {
  private outputBaseDir: string

  constructor(outputBaseDir: string) {
    this.outputBaseDir = outputBaseDir
  }

  async writeTaskPackage(task: GeneratedTask, taskIndex: number): Promise<string> {
    const taskDir = this.getTaskDirectory(taskIndex)

    if (!existsSync(taskDir)) {
      mkdirSync(taskDir, { recursive: true })
    }

    await this.writeTaskSpec(task.spec, taskDir)
    await this.writeFeaturePatch(task.featurePatch, taskDir)
    await this.writeTestSuite(task.testSuite, taskDir)
    await this.writeValidationReport(task.validationReport, taskDir)

    return taskDir
  }

  private getTaskDirectory(index: number): string {
    return join(this.outputBaseDir, `task-${index + 1}`)
  }

  private async writeTaskSpec(spec: TaskSpec, taskDir: string): Promise<void> {
    const specPath = join(taskDir, 'task.json')
    const content = JSON.stringify(spec, null, 2)
    writeFileSync(specPath, content)
  }

  private async writeFeaturePatch(patch: string, taskDir: string): Promise<void> {
    const patchPath = join(taskDir, 'feature.patch')
    writeFileSync(patchPath, patch)
  }

  private async writeTestSuite(testSuite: string, taskDir: string): Promise<void> {
    const testPath = join(taskDir, 'feature.test.ts')
    writeFileSync(testPath, testSuite)
  }

  private async writeValidationReport(report: ValidationReport, taskDir: string): Promise<void> {
    const reportPath = join(taskDir, 'validation-report.json')
    const content = JSON.stringify(report, null, 2)
    writeFileSync(reportPath, content)
  }

  async writeAllTasks(tasks: GeneratedTask[]): Promise<string[]> {
    const writtenPaths: string[] = []

    for (let i = 0; i < tasks.length; i++) {
      const path = await this.writeTaskPackage(tasks[i], i)
      writtenPaths.push(path)
    }

    await this.writeSummary(tasks)

    return writtenPaths
  }

  async writeSummary(tasks: GeneratedTask[]): Promise<void> {
    const summaryPath = join(this.outputBaseDir, 'SUMMARY.md')
    const lines = [
      '# Generated Tasks Summary',
      '',
      `Total tasks: ${tasks.length}`,
      '',
      '## Task Details',
      ''
    ]

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i]
      const status = task.validationReport.passed ? 'PASSED' : 'FAILED'
      lines.push(`${i + 1}. ${status} ${task.spec.title}`)
      lines.push(`   - Type: ${task.spec.featureType}`)
      lines.push(`   - Files: ${task.spec.scope.join(', ')}`)
      lines.push('')
    }

    writeFileSync(summaryPath, lines.join('\n'))
  }

  async ensureOutputDirectory(): Promise<void> {
    if (!existsSync(this.outputBaseDir)) {
      mkdirSync(this.outputBaseDir, { recursive: true })
    }
  }

  getOutputDirectory(): string {
    return this.outputBaseDir
  }

  async listGeneratedTasks(): Promise<string[]> {
    if (!existsSync(this.outputBaseDir)) {
      return []
    }

    const fs = require('fs')
    const entries = fs.readdirSync(this.outputBaseDir, { withFileTypes: true })
    return entries
      .filter((e: { isDirectory: () => boolean; name: string }) => e.isDirectory() && e.name.startsWith('task-'))
      .map((e: { name: string }) => e.name)
  }

  validateTaskPackage(taskDir: string): boolean {
    const requiredFiles = ['task.json', 'feature.patch', 'feature.test.ts', 'validation-report.json']

    for (const file of requiredFiles) {
      if (!existsSync(join(taskDir, file))) {
        return false
      }
    }

    try {
      const spec = JSON.parse(readFileSync(join(taskDir, 'task.json'), 'utf-8'))
      const report = JSON.parse(readFileSync(join(taskDir, 'validation-report.json'), 'utf-8'))

      return spec && report && typeof spec.id === 'string' && typeof report.passed === 'boolean'
    } catch {
      return false
    }
  }
}