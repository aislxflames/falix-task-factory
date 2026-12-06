import { exec } from 'child_process'
import { existsSync, mkdirSync, rmSync } from 'fs'
import { join, basename } from 'path'

export class WorktreeManager {
  private repoUrl: string
  private repoPath: string
  private commitHash: string
  private basePath: string
  private isRemoteUrl: boolean = false

  constructor(repoUrl: string, commitHash: string, worktreeBasePath: string) {
    this.repoUrl = repoUrl
    this.commitHash = commitHash
    this.basePath = worktreeBasePath
    this.isRemoteUrl = this.isRemoteRepository(repoUrl)
    this.repoPath = this.computeRepoPath(repoUrl)
  }

  private computeRepoPath(repoUrl: string): string {
    if (this.isRemoteUrl) {
      const name = basename(repoUrl.replace(/\.git$/, ''))
      return join(this.basePath, '.cloned-repo', name)
    }
    return repoUrl
  }

  private isRemoteRepository(path: string): boolean {
    return path.startsWith('http://') ||
           path.startsWith('https://') ||
           path.startsWith('git@') ||
           path.includes('github.com') ||
           path.includes('gitlab.com') ||
           path.includes('bitbucket.org')
  }

  async initialize(): Promise<void> {
    if (!existsSync(this.basePath)) {
      mkdirSync(this.basePath, { recursive: true })
    }
    await this.ensureRepositoryExists()
  }

  private async ensureRepositoryExists(): Promise<void> {
    if (!existsSync(this.repoPath) || !this.isDirectory(this.repoPath)) {
      await this.cleanupDirIfNeeded(this.repoPath)
      await this.cloneRepository()
      return
    }

    const gitDir = join(this.repoPath, '.git')
    const isBare = (await this.runCommand(`git -C "${this.repoPath}" rev-parse --is-bare-repository 2>/dev/null || echo "unknown"`)).trim()
    if (isBare !== 'true' && !existsSync(gitDir)) {
      await this.cleanupDirIfNeeded(this.repoPath)
      await this.cloneRepository()
    }
  }

  private cleanupDirIfNeeded(dirPath: string): void {
    if (existsSync(dirPath)) {
      rmSync(dirPath, { recursive: true, force: true })
    }
  }

  private isDirectory(path: string): boolean {
    try {
      const stats = require('fs').statSync(path)
      return stats.isDirectory()
    } catch {
      return false
    }
  }

  private async cloneRepository(): Promise<void> {
    const url = this.isRemoteUrl ? this.repoUrl : this.repoPath
    const cloneCmd = this.isRemoteUrl
      ? `git clone "${url}" "${this.repoPath}" --depth 1`
      : `git clone "${url}" "${this.repoPath}"`

    console.log('Cloning repository...')
    await this.runCommand(cloneCmd)

    if (this.commitHash && this.commitHash !== 'HEAD') {
      console.log(`Checking out commit: ${this.commitHash.substring(0, 7)}...`)
      await this.runCommand(`git -C "${this.repoPath}" fetch origin "${this.commitHash}" --depth 1 2>&1 || true`)
      await this.runCommand(`git -C "${this.repoPath}" checkout -b task-factory-work ${this.commitHash} 2>&1 ||
        git -C "${this.repoPath}" checkout ${this.commitHash}`)
    }
  }

  async createWorktree(worktreePath: string): Promise<void> {
    if (existsSync(worktreePath)) {
      await this.cleanupWorktree(worktreePath)
    }
    await this.runCommand(`git -C "${this.repoPath}" worktree add "${worktreePath}" ${this.commitHash}`)
  }

  async cleanupWorktree(worktreePath: string): Promise<void> {
    if (existsSync(worktreePath)) {
      const isWorktree = await this.isWorkingTree(worktreePath)
      if (isWorktree) {
        try {
          await this.runCommand(`git -C "${this.repoPath}" worktree remove "${worktreePath}" --force`)
        } catch (error) {
          rmSync(worktreePath, { recursive: true, force: true })
        }
      } else {
        rmSync(worktreePath, { recursive: true, force: true })
      }
    }
  }

  private async isWorkingTree(worktreePath: string): Promise<boolean> {
    try {
      const gitFile = join(worktreePath, '.git')
      if (existsSync(gitFile)) {
        const content = readFileSync(gitFile, 'utf-8')
        return content.startsWith('gitdir:')
      }
      return false
    } catch {
      return false
    }
  }

  async cleanupAllWorktrees(): Promise<void> {
    const result = await this.runCommand(`git -C "${this.repoPath}" worktree list --porcelain`)
    const worktreeLines = result.split('\n')
    const worktrees: string[] = []
    for (const line of worktreeLines) {
      if (line.startsWith('worktree ')) {
        const path = line.substring(9).trim()
        if (path !== 'bare' && path !== this.repoPath) {
          worktrees.push(path)
        }
      }
    }
    for (const worktree of worktrees) {
      await this.runCommand(`git -C "${this.repoPath}" worktree remove "${worktree}" --force`)
    }
  }

  async resetToCleanState(worktreePath: string): Promise<void> {
    await this.runCommand(`git -C "${worktreePath}" checkout -- .`)
    await this.runCommand(`git -C "${worktreePath}" checkout -- *`)
  }

  getWorktreePath(name: string): string {
    return join(this.basePath, name)
  }

  async getCommitHash(worktreePath: string): Promise<string> {
    const result = await this.runCommand(`git -C "${worktreePath}" rev-parse HEAD`)
    return result.trim()
  }

  async hasTests(worktreePath: string): Promise<boolean> {
    const packageJsonPath = join(worktreePath, 'package.json')
    if (!existsSync(packageJsonPath)) {
      return false
    }
    return true
  }

  getRepositoryPath(): string {
    return this.repoPath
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