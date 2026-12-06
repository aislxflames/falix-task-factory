import { exec } from 'child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { join, extname } from 'path'
import type { FileInfo, FunctionInfo, ClassInfo, InterfaceInfo, TypeInfo, DependencyInfo, RepositoryInfo, CommitInfo, ProjectContext, BuildConfigInfo } from '../types/task-models.js'

export class RepoScanner {
  private repoPath: string

  constructor(repoPath: string) {
    this.repoPath = repoPath
  }

  async scanRepository(): Promise<RepositoryInfo> {
    const name = this.repoPath.split('/').pop() || 'unknown'
    const urlResult = await this.runCommand(`git -C "${this.repoPath}" remote get-url origin 2>/dev/null || echo "unknown"`)

    return {
      name,
      path: this.repoPath,
      url: urlResult.trim(),
      type: this.detectRepoType()
    }
  }

  detectRepoType(): string {
    if (!existsSync(join(this.repoPath, 'package.json'))) {
      return 'unknown'
    }
    const packageJson = readFileSync(join(this.repoPath, 'package.json'), 'utf-8')
    const pkg = JSON.parse(packageJson)
    if (pkg.private) return 'npm'
    if (pkg.name?.includes('react')) return 'react'
    if (pkg.dependencies?.['express'] || pkg.dependencies?.['koa']) return 'nodejs'
    return 'npm'
  }

  async getCommitHistory(limit = 50): Promise<CommitInfo[]> {
    const result = await this.runCommand(`git -C "${this.repoPath}" log --pretty=format:"%H|%s|%an|%ad" -n ${limit}`)
    return result.split('\n').filter(line => line && line.length > 0).map(line => {
      const [hash, message, author, date] = line.split('|')
      return { hash, message, author, date }
    })
  }

  scanAllFiles(): FileInfo[] {
    const files: FileInfo[] = []
    this.walkDirectory(this.repoPath, files)
    return files
  }

  private walkDirectory(dir: string, files: FileInfo[]): void {
    if (!existsSync(dir)) return

    const entries = readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.git' && !entry.name.startsWith('.')) {
          this.walkDirectory(fullPath, files)
        }
      } else if (entry.isFile()) {
        const ext = extname(entry.name)
        if (['.ts', '.js', '.tsx', '.jsx', '.json'].includes(ext)) {
          const info = this.scanFile(fullPath)
          if (info) files.push(info)
        }
      }
    }
  }

  scanFile(filePath: string): FileInfo | null {
    if (!existsSync(filePath)) return null

    try {
      const content = readFileSync(filePath, 'utf-8')
      const stat = statSync(filePath)
      const language = this.detectLanguage(extname(filePath))

      const functions = this.extractFunctions(content)
      const classes = this.extractClasses(content)
      const interfaces = this.extractInterfaces(content)
      const types = this.extractTypes(content)
      const dependencies = this.extractDependencies(content, language)

      return {
        path: filePath.replace(this.repoPath, ''),
        language,
        linesOfCode: content.split('\n').length,
        functions,
        classes,
        interfaces,
        types,
        dependencies
      }
    } catch {
      return null
    }
  }

  detectLanguage(ext: string): string {
    const langMap: Record<string, string> = {
      '.ts': 'TypeScript',
      '.tsx': 'TSX',
      '.js': 'JavaScript',
      '.jsx': 'JSX',
      '.json': 'JSON'
    }
    return langMap[ext] || 'unknown'
  }

  extractFunctions(content: string): FunctionInfo[] {
    const functions: FunctionInfo[] = []
    const functionRegex = /function\s+(\w+)\s*\(([^)]*)\)|(\w+)\s*\(([^)]*)\)\s*(?::\s*[\w<>?,]+)?\s*=>|async\s+function\s+(\w+)\s*\(([^)]*)\)/g

    let match
    while ((match = functionRegex.exec(content)) !== null) {
      const name = match[1] || match[4]
      const params = match[2] || match[5] || match[3]
      functions.push({
        name: name || 'anonymous',
        lineNumber: content.substring(0, match.index).split('\n').length,
        parameters: this.parseParameters(params || ''),
        returnType: 'any',
        isAsync: match[0].includes('async'),
        isStatic: false
      })
    }
    return functions
  }

  extractClasses(content: string): ClassInfo[] {
    const classes: ClassInfo[] = []
    const classRegex = /class\s+(\w+)(\s*extends\s+(\w+))?\s*\{/g

    let match
    while ((match = classRegex.exec(content)) !== null) {
      classes.push({
        name: match[1],
        lineNumber: content.substring(0, match.index).split('\n').length,
        methods: [],
        properties: []
      })
    }
    return classes
  }

  extractInterfaces(content: string): InterfaceInfo[] {
    const interfaces: InterfaceInfo[] = []
    const interfaceRegex = /interface\s+(\w+)(\s*extends\s+[\w\s,]+)?\s*\{/g

    let match
    while ((match = interfaceRegex.exec(content)) !== null) {
      interfaces.push({
        name: match[1],
        lineNumber: content.substring(0, match.index).split('\n').length,
        properties: [],
        methods: []
      })
    }
    return interfaces
  }

  extractTypes(content: string): TypeInfo[] {
    const types: TypeInfo[] = []
    const typeRegex = /type\s+(\w+)\s*=/g

    let match
    while ((match = typeRegex.exec(content)) !== null) {
      types.push({
        name: match[1],
        lineNumber: content.substring(0, match.index).split('\n').length
      })
    }
    return types
  }

  parseParameters(paramsStr: string): Array<{ name: string; type: string }> {
    if (!paramsStr.trim()) return []

    return paramsStr.split(',').map(p => {
      const parts = p.trim().split(':')
      return {
        name: parts[0]?.trim() || 'unknown',
        type: parts[1]?.trim() || 'any'
      }
    }).filter(p => p.name)
  }

  extractDependencies(content: string, language: string): DependencyInfo[] {
    const deps: DependencyInfo[] = []
    const importRegex = /import\s+.*from\s+['"]([^'"]+)['"]/g
    const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g

    let match
    while ((match = importRegex.exec(content)) !== null) {
      if (!match[1].startsWith('.') && !match[1].startsWith('/')) {
        deps.push({ name: match[1], version: 'unknown', isExternal: true })
      }
    }
    while ((match = requireRegex.exec(content)) !== null) {
      if (!match[1].startsWith('.') && !match[1].startsWith('/')) {
        deps.push({ name: match[1], version: 'unknown', isExternal: true })
      }
    }
    return deps
  }

  async getEntryPoints(): Promise<FileInfo[]> {
    const packageJsonPath = join(this.repoPath, 'package.json')
    if (!existsSync(packageJsonPath)) return []

    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
    const main = packageJson.main || 'index.js'
    const basePath = join(this.repoPath, main)

    if (existsSync(basePath)) {
      return [this.scanFile(basePath)!]
    }

    const srcPath = join(this.repoPath, 'src')
    if (existsSync(srcPath)) {
      return this.scanDirectoryForEntryPoints(srcPath)
    }

    return []
  }

  scanDirectoryForEntryPoints(dir: string): FileInfo[] {
    const files: FileInfo[] = []
    try {
      const entries = readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = join(dir, entry.name)
        if (entry.isDirectory() && entry.name !== 'node_modules') {
          files.push(...this.scanDirectoryForEntryPoints(fullPath))
        } else if (entry.isFile() && entry.name.endsWith('.ts')) {
          files.push(this.scanFile(fullPath)!)
        }
      }
    } catch {
    }
    return files
  }

  async buildProjectContext(): Promise<ProjectContext> {
    const repository = await this.scanRepository()
    const files = this.scanAllFiles()
    const entryPoints = await this.getEntryPoints()
    const testFiles = files.filter(f => f.path.includes('test') || f.path.includes('spec'))

    return {
      repository,
      files,
      entryPoints,
      publicApi: files.filter(f => f.path.includes('src') && !f.path.includes('test')),
      testFiles,
      buildConfig: this.extractBuildConfig()
    }
  }

  extractBuildConfig(): BuildConfigInfo {
    const packageJsonPath = join(this.repoPath, 'package.json')
    if (!existsSync(packageJsonPath)) {
      return {
        entryPoint: 'index.ts',
        mainField: 'main',
        buildDirectory: 'dist'
      }
    }

    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
    return {
      entryPoint: packageJson.main || 'index.js',
      mainField: packageJson.mainField || 'main',
      buildDirectory: packageJson.dir || 'dist'
    }
  }

  private runCommand(command: string): Promise<string> {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout) => {
        if (error) {
          reject(error)
        } else {
          resolve(stdout)
        }
      })
    })
  }
}