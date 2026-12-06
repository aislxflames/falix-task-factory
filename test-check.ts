import { RepoScanner } from './src/analysis/repo-scanner.js'

const worktreePath = '/tmp/task-factory-worktrees/main'

const scanner = new RepoScanner(worktreePath)
scanner.buildProjectContext().then(ctx => {
  const srcFiles = ctx.files.filter(f => f.path.includes('src') && !f.path.includes('test') && !f.path.includes('node_modules')).slice(0, 5)
  
  function readFileSafely(path: string): string | null {
    try {
      const fs = require('fs')
      return fs.readFileSync(path, 'utf-8')
    } catch {
      return null
    }
  }
  
  for (const file of srcFiles) {
    const content = readFileSafely(worktreePath + '/' + file.path)
    const hasValidation = content ? /validate/i.test(content) : false
    console.log('File:', file.path, 'Content length:', content?.length || 0, 'Has validation:', hasValidation)
  }
})
