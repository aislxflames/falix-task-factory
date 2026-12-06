import type { FactoryConfig, TaskFactoryOptions } from '../types/task-models.js'

export type { FactoryConfig, TaskFactoryOptions }

export function loadConfig(): FactoryConfig {
  const env = process.env
  return {
    repositoryUrl: env.TASK_REPO_URL || '/tmp/task-repo',
    targetCommit: env.TASK_TARGET_COMMIT || '',
    numberOfTasks: parseInt(env.TASK_NUMBER_OF_TASKS || '5', 10),
    outputDirectory: env.TASK_OUTPUT_DIR || './generated-tasks',
    llmApiKey: env.LLM_API_KEY || '',
    modelName: env.LLM_MODEL || 'qwen2.5-coder:7b',
    maxTokens: parseInt(env.OPENAI_MAX_TOKENS || '4000', 10),
    temperature: parseFloat(env.OPENAI_TEMPERATURE || '0.7'),
    worktreeBasePath: env.WORKTREE_BASE_PATH || '/tmp/task-factory-worktrees',
    llmProvider: env.LLM_PROVIDER || 'local',
    llmBaseUrl: env.LLM_BASE_URL || 'http://localhost:11434/v1'
  }
}

export function validateConfig(config: FactoryConfig): string[] {
  const errors: string[] = []
  if (!config.repositoryUrl) {
    errors.push('Repository URL is required')
  }
  if (!config.targetCommit) {
    errors.push('Target commit hash is required')
  }
  if (config.numberOfTasks < 1 || config.numberOfTasks > 10) {
    errors.push('Number of tasks must be between 1 and 10')
  }
  return errors
}