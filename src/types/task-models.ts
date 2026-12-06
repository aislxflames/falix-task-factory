export interface RepositoryInfo {
  name: string
  path: string
  url: string
  type: string
}

export interface CommitInfo {
  hash: string
  message: string
  author: string
  date: string
}

export interface FileInfo {
  path: string
  language: string
  linesOfCode: number
  functions: FunctionInfo[]
  classes: ClassInfo[]
  interfaces: InterfaceInfo[]
  types: TypeInfo[]
  dependencies: DependencyInfo[]
}

export interface FunctionInfo {
  name: string
  lineNumber: number
  parameters: ParameterInfo[]
  returnType: string
  isAsync: boolean
  isStatic: boolean
}

export interface ParameterInfo {
  name: string
  type: string
  defaultValue?: string
}

export interface ClassInfo {
  name: string
  lineNumber: number
  methods: MethodInfo[]
  properties: PropertyInfo[]
}

export interface MethodInfo {
  name: string
  parameters: ParameterInfo[]
  returnType: string
  visibility: 'public' | 'private' | 'protected'
  isStatic: boolean
}

export interface PropertyInfo {
  name: string
  type: string
  visibility: 'public' | 'private' | 'protected'
  isStatic: boolean
}

export interface InterfaceInfo {
  name: string
  lineNumber: number
  properties: PropertyInfo[]
  methods: MethodInfo[]
}

export interface TypeInfo {
  name: string
  lineNumber: number
  typeArguments?: string[]
}

export interface DependencyInfo {
  name: string
  version: string
  isExternal: boolean
}

export interface ProjectContext {
  repository: RepositoryInfo
  files: FileInfo[]
  entryPoints: FileInfo[]
  publicApi: FileInfo[]
  testFiles: FileInfo[]
  buildConfig: BuildConfigInfo
}

export interface BuildConfigInfo {
  entryPoint: string
  mainField: string
  buildDirectory: string
}

export interface FactoryConfig {
  repositoryUrl: string
  targetCommit: string
  numberOfTasks: number
  outputDirectory: string
  llmApiKey: string
  modelName: string
  maxTokens: number
  temperature: number
  worktreeBasePath: string
  llmProvider: string
  llmBaseUrl: string
}

export interface TaskFactoryOptions {
  repositoryUrl?: string
  targetCommit?: string
  numberOfTasks?: number
  outputDirectory?: string
  llmApiKey?: string
  modelName?: string
  maxTokens?: number
  temperature?: number
  worktreeBasePath?: string
  llmProvider?: string
  llmBaseUrl?: string
}

export type FeatureType =
  | '-validation-rules'
  | 'filtering-querying'
  | 'state-lifecycle'
  | 'formatting-serialization'
  | 'event-hook-integration'

export interface TaskSpec {
  id: string
  title: string
  description: string
  featureType: FeatureType
  scope: string[]
  constraints: string[]
  acceptanceCriteria: string[]
}

export interface GeneratedTask {
  spec: TaskSpec
  featurePatch: string
  testSuite: string
  validationReport: ValidationReport
}

export interface ValidationReport {
  passed: boolean
  baselineTestsPassed: boolean
  newTestsPassed: boolean
  testResults: TestResult[]
  errors?: string[]
}

export interface TestResult {
  testName: string
  passed: boolean
  duration: number
  error?: string
}