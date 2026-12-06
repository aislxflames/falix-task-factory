import { writeFileSync } from 'fs'
import type { TaskSpec, FeatureType } from '../types/task-models.js'

export class PatchGenerator {
  private taskSpec: TaskSpec

  constructor(taskSpec: TaskSpec) {
    this.taskSpec = taskSpec
  }

  async generatePatch(targetPath: string): Promise<string> {
    const patch = await this.buildPatchContent()
    writeFileSync(targetPath, patch)
    return patch
  }

  private async buildPatchContent(): Promise<string> {
    const featureName = this.getFeatureName(this.taskSpec.featureType)
    const filePath = this.taskSpec.scope[0]

    const patchBuilder: string[] = []
    patchBuilder.push(`--- a/${filePath}\n`)
    patchBuilder.push(`+++ b/${filePath}\n`)

    switch (this.taskSpec.featureType) {
      case '-validation-rules':
        return this.generateValidationPatch(patchBuilder, filePath, featureName)
      case 'filtering-querying':
        return this.generateFilteringPatch(patchBuilder, filePath, featureName)
      case 'state-lifecycle':
        return this.generateStateLifecyclePatch(patchBuilder, filePath, featureName)
      case 'formatting-serialization':
        return this.generateFormattingPatch(patchBuilder, filePath, featureName)
      case 'event-hook-integration':
        return this.generateEventPatch(patchBuilder, filePath, featureName)
      default:
        return patchBuilder.join('')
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

  private generateValidationPatch(
    patchBuilder: string[],
    filePath: string,
    featureName: string
  ): string {
    if (filePath.endsWith('.ts')) {
      patchBuilder.push(`@@ -0,0 +1,25 @@\n`)
      patchBuilder.push(`+export interface ValidationRule {\n`)
      patchBuilder.push(`+  name: string\n`)
      patchBuilder.push(`+  validate: (value: unknown) => boolean\n`)
      patchBuilder.push(`+  message: string\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export interface ValidationResult {\n`)
      patchBuilder.push(`+  isValid: boolean\n`)
      patchBuilder.push(`+  errors: string[]\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export const createValidator = (rules: ValidationRule[]) => {\n`)
      patchBuilder.push(`+  return (value: unknown): ValidationResult => {\n`)
      patchBuilder.push(`+    const errors: string[] = []\n`)
      patchBuilder.push(`+    for (const rule of rules) {\n`)
      patchBuilder.push(`+      if (!rule.validate(value)) {\n`)
      patchBuilder.push(`+        errors.push(rule.message)\n`)
      patchBuilder.push(`+      }\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    return { isValid: errors.length === 0, errors }\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+}\n`)
    }
    return patchBuilder.join('')
  }

  private generateFilteringPatch(
    patchBuilder: string[],
    filePath: string,
    featureName: string
  ): string {
    if (filePath.endsWith('.ts')) {
      patchBuilder.push(`@@ -0,0 +1,30 @@\n`)
      patchBuilder.push(`+export interface QueryParams<T> {\n`)
      patchBuilder.push(`+  where?: Partial<T>\n`)
      patchBuilder.push(`+  sortBy?: keyof T\n`)
      patchBuilder.push(`+  sortOrder?: 'asc' | 'desc'\n`)
      patchBuilder.push(`+  limit?: number\n`)
      patchBuilder.push(`+  offset?: number\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export interface FilterResult<T> {\n`)
      patchBuilder.push(`+  data: T[]\n`)
      patchBuilder.push(`+  total: number\n`)
      patchBuilder.push(`+  hasMore: boolean\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export const applyFilter = <T>(items: T[], params: QueryParams<T>): FilterResult<T> => {\n`)
      patchBuilder.push(`+  let result = [...items]\n`)
      patchBuilder.push(`+  if (params.where) {\n`)
      patchBuilder.push(`+    result = result.filter(item =>\n`)
      patchBuilder.push(`+      Object.entries(params.where).every(([key, value]) =>\n`)
      patchBuilder.push(`+        item[key as keyof T] === value\n`)
      patchBuilder.push(`+      )\n`)
      patchBuilder.push(`+    )\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+  if (params.sortBy) {\n`)
      patchBuilder.push(`+    result.sort((a, b) => {\n`)
      patchBuilder.push(`+      const aVal = a[params.sortBy!]\n`)
      patchBuilder.push(`+      const bVal = b[params.sortBy!]\n`)
      patchBuilder.push(`+      if (aVal < bVal) return params.sortOrder === 'asc' ? -1 : 1\n`)
      patchBuilder.push(`+      if (aVal > bVal) return params.sortOrder === 'asc' ? 1 : -1\n`)
      patchBuilder.push(`+      return 0\n`)
      patchBuilder.push(`+    })\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+  const start = params.offset || 0\n`)
      patchBuilder.push(`+  const end = params.limit ? start + params.limit : result.length\n`)
      patchBuilder.push(`+  return { data: result.slice(start, end), total: result.length, hasMore: end < result.length }\n`)
      patchBuilder.push(`+}\n`)
    }
    return patchBuilder.join('')
  }

  private generateStateLifecyclePatch(
    patchBuilder: string[],
    filePath: string,
    featureName: string
  ): string {
    if (filePath.endsWith('.ts')) {
      patchBuilder.push(`@@ -0,0 +1,40 @@\n`)
      patchBuilder.push(`+export type StateHook<T> = {\n`)
      patchBuilder.push(`+  beforeTransition?: (state: T, action: string) => void | Promise<void>\n`)
      patchBuilder.push(`+  afterTransition?: (state: T, action: string) => void | Promise<void>\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export interface LifecycleMiddleware<T> {\n`)
      patchBuilder.push(`+  name: string\n`)
      patchBuilder.push(`+  beforeAll?: (action: string, state: T) => void | Promise<void>\n`)
      patchBuilder.push(`+  afterAll?: (action: string, state: T) => void | Promise<void>\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export class StateManager<T> {\n`)
      patchBuilder.push(`+  private middlewares: LifecycleMiddleware<T>[] = []\n`)
      patchBuilder.push(`+  private hooks: StateHook<T> | null = null\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  use(hook: StateHook<T>): void {\n`)
      patchBuilder.push(`+    this.hooks = hook\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  addMiddleware(middleware: LifecycleMiddleware<T>): void {\n`)
      patchBuilder.push(`+    this.middlewares.push(middleware)\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  async transition(state: T, action: string): Promise<T> {\n`)
      patchBuilder.push(`+    for (const mw of this.middlewares) {\n`)
      patchBuilder.push(`+      if (mw.beforeAll) await mw.beforeAll(action, state)\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    if (this.hooks?.beforeTransition) await this.hooks.beforeTransition(state, action)\n`)
      patchBuilder.push(`+    const newState = { ...state }\n`)
      patchBuilder.push(`+    if (this.hooks?.afterTransition) await this.hooks.afterTransition(newState, action)\n`)
      patchBuilder.push(`+    for (const mw of this.middlewares) {\n`)
      patchBuilder.push(`+      if (mw.afterAll) await mw.afterAll(action, newState)\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    return newState\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+}\n`)
    }
    return patchBuilder.join('')
  }

  private generateFormattingPatch(
    patchBuilder: string[],
    filePath: string,
    featureName: string
  ): string {
    if (filePath.endsWith('.ts')) {
      patchBuilder.push(`@@ -0,0 +1,35 @@\n`)
      patchBuilder.push(`+export type OutputFormat = 'json' | 'xml' | 'csv' | 'yaml'\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export interface FormatterOptions {\n`)
      patchBuilder.push(`+  format?: OutputFormat\n`)
      patchBuilder.push(`+  pretty?: boolean\n`)
      patchBuilder.push(`+  customSerializer?: (data: unknown) => string\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export class DataFormatter {\n`)
      patchBuilder.push(`+  format(data: unknown, options: FormatterOptions = {}): string {\n`)
      patchBuilder.push(`+    if (options.customSerializer) {\n`)
      patchBuilder.push(`+      return options.customSerializer(data)\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    switch (options.format) {\n`)
      patchBuilder.push(`+      case 'json':\n`)
      patchBuilder.push(`+        return options.pretty\n`)
      patchBuilder.push(`+          ? JSON.stringify(data, null, 2)\n`)
      patchBuilder.push(`+          : JSON.stringify(data)\n`)
      patchBuilder.push(`+      case 'yaml':\n`)
      patchBuilder.push(`+        return this.toYaml(data)\n`)
      patchBuilder.push(`+      case 'xml':\n`)
      patchBuilder.push(`+        return this.toXml(data)\n`)
      patchBuilder.push(`+      case 'csv':\n`)
      patchBuilder.push(`+        return this.toCsv(data)\n`)
      patchBuilder.push(`+      default:\n`)
      patchBuilder.push(`+        return JSON.stringify(data)\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  private toYaml(data: unknown): string {\n`)
      patchBuilder.push(`+    return JSON.stringify(data)\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  private toXml(data: unknown): string {\n`)
      patchBuilder.push(`+    return '<root>' + JSON.stringify(data) + '</root>'\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  private toCsv(data: unknown): string {\n`)
      patchBuilder.push(`+    return JSON.stringify([data])\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+}\n`)
    }
    return patchBuilder.join('')
  }

  private generateEventPatch(
    patchBuilder: string[],
    filePath: string,
    featureName: string
  ): string {
    if (filePath.endsWith('.ts')) {
      patchBuilder.push(`@@ -0,0 +1,45 @@\n`)
      patchBuilder.push(`+export interface EventHandler<T = unknown> {\n`)
      patchBuilder.push(`+  (event: T): void | Promise<void>\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export interface EventHook<T = unknown> {\n`)
      patchBuilder.push(`+  before?: (event: T) => void | Promise<void>\n`)
      patchBuilder.push(`+  after?: (event: T) => void | Promise<void>\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export class EventBus {\n`)
      patchBuilder.push(`+  private handlers: Map<string, EventHandler[]> = new Map()\n`)
      patchBuilder.push(`+  private hooks: Map<string, EventHook> = new Map()\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  on<T>(event: string, handler: EventHandler<T>): void {\n`)
      patchBuilder.push(`+    if (!this.handlers.has(event)) {\n`)
      patchBuilder.push(`+      this.handlers.set(event, [])\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    this.handlers.get(event)!.push(handler as EventHandler)\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  useHook<T>(event: string, hook: EventHook<T>): void {\n`)
      patchBuilder.push(`+    this.hooks.set(event, hook as EventHook)\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+  async emit<T>(event: string, data: T): Promise<void> {\n`)
      patchBuilder.push(`+    const hooks = this.hooks.get(event)\n`)
      patchBuilder.push(`+    if (hooks?.before) await hooks.before(data)\n`)
      patchBuilder.push(`+    const handlers = this.handlers.get(event) || []\n`)
      patchBuilder.push(`+    for (const handler of handlers) {\n`)
      patchBuilder.push(`+      await handler(data)\n`)
      patchBuilder.push(`+    }\n`)
      patchBuilder.push(`+    if (hooks?.after) await hooks.after(data)\n`)
      patchBuilder.push(`+  }\n`)
      patchBuilder.push(`+}\n`)
      patchBuilder.push(`+\n`)
      patchBuilder.push(`+export const createEventBus = (): EventBus => new EventBus()\n`)
    }
    return patchBuilder.join('')
  }
}