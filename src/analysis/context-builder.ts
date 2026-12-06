import type { ProjectContext, FileInfo, FeatureType, TaskSpec } from '../types/task-models.js'
import { RepoScanner } from './repo-scanner.js'
import { readFileSync } from 'fs'
import { join } from 'path'

export class ContextBuilder {
  private projectContext: ProjectContext
  private worktreePath: string
  private featureTypes: FeatureType[] = [
    '-validation-rules',
    'filtering-querying',
    'state-lifecycle',
    'formatting-serialization',
    'event-hook-integration'
  ]

  constructor(projectContext: ProjectContext, worktreePath: string) {
    this.projectContext = projectContext
    this.worktreePath = worktreePath
  }

  async buildAnalysisContext(): Promise<string> {
    const sections: string[] = []

    sections.push('=== PROJECT OVERVIEW ===\n')
    sections.push(`Repository: ${this.projectContext.repository.name}\n`)
    sections.push(`Type: ${this.projectContext.repository.type}\n`)
    sections.push(`Total files: ${this.projectContext.files.length}\n`)
    sections.push(`Entry points: ${this.projectContext.entryPoints.length}\n`)

    sections.push('\n=== ENTRY POINTS ===\n')
    for (const file of this.projectContext.entryPoints) {
      sections.push(`- ${file.path} (${file.language}, ${file.linesOfCode} lines)\n`)
      sections.push(`  Functions: ${file.functions.length}\n`)
      sections.push(`  Classes: ${file.classes.length}\n`)
    }

    sections.push('\n=== KEY COMPONENTS ===\n')
    const keyFiles = this.projectContext.files
      .filter(f => f.path.includes('src'))
      .filter(f => !f.path.includes('test') && !f.path.includes('node_modules'))
      .sort((a, b) => b.functions.length + b.classes.length - (a.functions.length + a.classes.length))
      .slice(0, 10)

    for (const file of keyFiles) {
      sections.push(`\n${file.path}:\n`)
      for (const fn of file.functions.slice(0, 5)) {
        sections.push(`  - ${fn.name}(${fn.parameters.map(p => `${p.name}: ${p.type}`).join(', ')}): ${fn.returnType}\n`)
      }
      for (const cls of file.classes) {
        sections.push(`  Class: ${cls.name}\n`)
        sections.push(`    Methods: ${cls.methods.length}\n`)
      }
    }

    sections.push('\n=== BUILD CONFIGURATION ===\n')
    sections.push(`Entry point: ${this.projectContext.buildConfig.entryPoint}\n`)
    sections.push(`Build directory: ${this.projectContext.buildConfig.buildDirectory}\n`)
    sections.push(`Main field: ${this.projectContext.buildConfig.mainField}\n`)

    return sections.join('')
  }

  identifyFeatureOpportunities(): FeatureOpportunity[] {
    const opportunities: FeatureOpportunity[] = []

    for (const file of this.projectContext.files) {
      if (!file.path.includes('src')) continue
      if (file.path.includes('test')) continue

      const hasValidation = this.checkFileForValidation(file)
      const hasFiltering = this.checkFileForFiltering(file)
      const hasState = this.checkFileForStateManagement(file)
      const hasEvents = this.checkFileForEventHandling(file)
      const hasFormatting = this.checkFileForFormatting(file)

      if (hasValidation) {
        opportunities.push({
          filePath: file.path,
          featureType: '-validation-rules',
          rationale: `File ${file.path} contains validation logic that can be extended`,
          priority: 'medium'
        })
      }

      if (hasFiltering) {
        opportunities.push({
          filePath: file.path,
          featureType: 'filtering-querying',
          rationale: `File ${file.path} has filtering and querying logic that can be enhanced`,
          priority: 'medium'
        })
      }

      if (hasState) {
        opportunities.push({
          filePath: file.path,
          featureType: 'state-lifecycle',
          rationale: `File ${file.path} manages state that can have lifecycle hooks`,
          priority: 'high'
        })
      }

      if (hasEvents) {
        opportunities.push({
          filePath: file.path,
          featureType: 'event-hook-integration',
          rationale: `File ${file.path} has event system that can expose hooks`,
          priority: 'medium'
        })
      }

      if (hasFormatting) {
        opportunities.push({
          filePath: file.path,
          featureType: 'formatting-serialization',
          rationale: `File ${file.path} has data that can be serialized differently`,
          priority: 'low'
        })
      }
    }

    return this.rankOpportunities(opportunities)
  }

  checkFileForValidation(file: FileInfo): boolean {
    const content = this.readFilePath(file.path) || ''
    const validationPatterns = [
      /validate/i,
      /schema/i,
      /validator/i,
      /rules?\s*[=:]/i,
      /\.\.required/i,
      /@.*valid/i
    ]
    return validationPatterns.some(p => p.test(content))
  }

  checkFileForStateManagement(file: FileInfo): boolean {
    const content = this.readFilePath(file.path) || ''
    const statePatterns = [
      /state\s*[=:]/i,
      /useState|useReducer/i,
      /store|State/i,
      /emit|emitters/i,
      /cache|Cache/i
    ]
    return statePatterns.some(p => p.test(content))
  }

  checkFileForEventHandling(file: FileInfo): boolean {
    const content = this.readFilePath(file.path) || ''
    const eventPatterns = [
      /on[A-Z]/i,
      /emit|emitters/i,
      /addEventListener|emit/i,
      /hook/i,
      /middleware/i,
      /listener/i
    ]
    return eventPatterns.some(p => p.test(content))
  }

  checkFileForFormatting(file: FileInfo): boolean {
    const content = this.readFilePath(file.path) || ''
    const formatPatterns = [
      /format/i,
      /serialize/i,
      /toJSON|toJson/i,
      /stringify/i,
      /parse/i,
      /pretty/i
    ]
    return formatPatterns.some(p => p.test(content))
  }

  checkFileForFiltering(file: FileInfo): boolean {
    const content = this.readFilePath(file.path) || ''
    const filterPatterns = [
      /filter/i,
      /query/i,
      /sort/i,
      /select/i,
      /where/i,
      /search/i
    ]
    return filterPatterns.some(p => p.test(content))
  }

  private readFilePath(relativePath: string): string | null {
    try {
      const fullPath = join(this.worktreePath, relativePath)
      return readFileSync(fullPath, 'utf-8')
    } catch {
      return null
    }
  }

  rankOpportunities(opportunities: FeatureOpportunity[]): FeatureOpportunity[] {
    const seenKeys = new Set<string>()
    const deduped: FeatureOpportunity[] = []

    for (const opp of opportunities) {
      const key = `${opp.filePath}::${opp.featureType}`
      if (!seenKeys.has(key)) {
        seenKeys.add(key)
        deduped.push(opp)
      }
    }

    return deduped
      .sort((a, b) => this.priorityScore(b.priority) - this.priorityScore(a.priority))
  }

  priorityScore(priority: string): number {
    const scores: Record<string, number> = {
      'high': 3,
      'medium': 2,
      'low': 1
    }
    return scores[priority] || 0
  }

  generateTaskSpec(
    opportunity: FeatureOpportunity,
    index: number
  ): TaskSpec {
    const featureNames: Record<FeatureType, string> = {
      '-validation-rules': 'Validation Rules',
      'filtering-querying': 'Filtering and Querying',
      'state-lifecycle': 'State Lifecycle',
      'formatting-serialization': 'Formatting and Serialization',
      'event-hook-integration': 'Event Hook Integration'
    }

    return {
      id: `task-${index + 1}`,
      title: `Extend ${featureNames[opportunity.featureType]} in ${opportunity.filePath}`,
      description: opportunity.rationale,
      featureType: opportunity.featureType,
      scope: [opportunity.filePath],
      constraints: [
        'Must be a NEW feature or change to existing behavior',
        'Must not fix bugs',
        'Must compile with TypeScript'
      ],
      acceptanceCriteria: [
        `Add at least one new ${opportunity.featureType.replace('-', '')} capability`,
        'All existing tests continue to pass',
        'New tests demonstrate the feature'
      ]
    }
  }
}

interface FeatureOpportunity {
  filePath: string
  featureType: FeatureType
  rationale: string
  priority: 'high' | 'medium' | 'low'
}