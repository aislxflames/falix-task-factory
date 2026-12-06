import { exec } from 'child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join, resolve } from 'path'

export class PatchApplier {
  async applyPatch(worktreePath: string, patchPath: string): Promise<boolean> {
    try {
      await this.runCommand(`git -C "${worktreePath}" apply "${patchPath}"`)
      return true
    } catch (error) {
      console.error(`Failed to apply patch: ${error}`)
      return false
    }
  }

  async revertChanges(worktreePath: string): Promise<void> {
    await this.runCommand(`git -C "${worktreePath}" reset --hard`)
    await this.runCommand(`git -C "${worktreePath}" clean -fd`)
  }

  async createPatch(worktreePath: string, outputFile: string): Promise<boolean> {
    try {
      const result = await this.runCommand(`git -C "${worktreePath}" diff HEAD`)
      if (!result) {
        return false
      }
      const content = `diff --git a/ (modified files)\n${result}`
      writeFileSync(outputFile, content)
      return true
    } catch (error) {
      console.error(`Failed to create patch: ${error}`)
      return false
    }
  }

  async createFeaturePatch(worktreePath: string, outputPath: string): Promise<string> {
    const output = await this.runCommand(`git -C "${worktreePath}" diff HEAD --no-color`)
    const content = output || ''
    writeFileSync(outputPath, content)
    return content
  }

  async stageAll(worktreePath: string): Promise<void> {
    await this.runCommand(`git -C "${worktreePath}" add -A`)
  }

  async commitChanges(worktreePath: string, message: string): Promise<string> {
    await this.runCommand(`git -C "${worktreePath}" commit -m "${message}"`)
    const result = await this.runCommand(`git -C "${worktreePath}" rev-parse HEAD`)
    return result.trim()
  }

  async generatePatchFromDiff(worktreePath: string, outputFile: string): Promise<boolean> {
    try {
      await this.runCommand(`git -C "${worktreePath}" diff --no-color HEAD > "${outputFile}"`)
      return existsSync(outputFile)
    } catch {
      return false
    }
  }

  async savePatch(worktreePath: string, patchContent: string, outputPath: string): Promise<void> {
    const fullPath = resolve(outputPath)
    const dir = join(fullPath, '..')
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    writeFileSync(fullPath, patchContent)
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