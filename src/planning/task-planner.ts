import type { TaskSpec, FeatureType } from '../types/task-models.js'
import { ContextBuilder } from '../analysis/context-builder.js'

export class TaskPlanner {
  private contextBuilder: ContextBuilder
  private usedFeatureTypes: Set<FeatureType> = new Set()

  constructor(contextBuilder: ContextBuilder) {
    this.contextBuilder = contextBuilder
  }

  planTasks(numberOfTasks: number): TaskSpec[] {
    const opportunities = this.contextBuilder.identifyFeatureOpportunities()
    const tasks: TaskSpec[] = []

    const typePriorityMap = new Map<FeatureType, number>([
      ['state-lifecycle', 0],
      ['filtering-querying', 1],
      ['event-hook-integration', 2],
      ['-validation-rules', 3],
      ['formatting-serialization', 4]
    ])

    const prioritizedOpportunities = opportunities
      .sort((a, b) => typePriorityMap.get(a.featureType)! - typePriorityMap.get(b.featureType)!)

    const seenTypes = new Set<FeatureType>()

    for (const opp of prioritizedOpportunities) {
      if (tasks.length >= numberOfTasks) break
      if (seenTypes.has(opp.featureType)) continue

      seenTypes.add(opp.featureType)
      const task = this.createTaskSpec(opp, tasks.length, opp.featureType)
      tasks.push(task)
    }

    return tasks
  }

  private createTaskSpec(
    opportunity: { filePath: string; featureType: FeatureType; rationale: string; priority: string },
    index: number,
    featureType: FeatureType
  ): TaskSpec {
    const featureName = this.getFeatureName(featureType)

    return {
      id: `task-${index + 1}`,
      title: `Implement ${featureName} Enhancement`,
      description: this.generateDescription(opportunity, featureType),
      featureType,
      scope: [opportunity.filePath],
      constraints: this.generateConstraints(featureType),
      acceptanceCriteria: this.generateAcceptanceCriteria(featureType)
    }
  }

  private getFeatureName(type: FeatureType): string {
    const names: Record<FeatureType, string> = {
      '-validation-rules': 'Validation Rules',
      'filtering-querying': 'Filtering and Querying',
      'state-lifecycle': 'State Lifecycle',
      'formatting-serialization': 'Formatting and Serialization',
      'event-hook-integration': 'Event Hook Integration'
    }
    return names[type]
  }

  private generateDescription(
    opportunity: { filePath: string; featureType: FeatureType; rationale: string },
    featureType: FeatureType
  ): string {
    const templates: Record<FeatureType, string> = {
      '-validation-rules': `Add comprehensive validation rules to the ${opportunity.filePath} module. The current validation can be extended with additional schema-based validation, custom validation functions, and validation error messages.`,
      'filtering-querying': `Extend the filtering and querying capabilities in ${opportunity.filePath}. Add support for complex query parameters, nested filtering, and result sorting options.`,
      'state-lifecycle': `Implement enhanced state lifecycle management in ${opportunity.filePath}. Add hooks for state transitions, middleware support, and persistence strategies.`,
      'formatting-serialization': `Add advanced formatting and serialization options to ${opportunity.filePath}. Support multiple output formats, custom formatters, and serialization hooks.`,
      'event-hook-integration': `Add event hook and middleware integration to ${opportunity.filePath}. Create an event system with before/after hooks, custom event emitters, and async event handling.`
    }
    return templates[featureType]
  }

  private generateConstraints(featureType: FeatureType): string[] {
    return [
      'Must be a NEW feature or change to existing behavior',
      'Must not fix bugs',
      'Must maintain backward compatibility',
      'Must include proper TypeScript types',
      'Compilation must succeed without errors'
    ]
  }

  private generateAcceptanceCriteria(featureType: FeatureType): string[] {
    return [
      `New ${this.getFeatureName(featureType).toLowerCase()} functionality is implemented`,
      'All baseline tests continue to pass',
      'New tests verify the feature works correctly',
      'Code follows TypeScript best practices',
      'No TypeScript compilation errors'
    ]
  }
}