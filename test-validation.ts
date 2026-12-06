import { RepoScanner } from './src/analysis/repo-scanner.js'
import { readFileSync } from 'fs'

const worktreePath = '/tmp/task-factory-worktrees/main'

const scanner = new RepoScanner(worktreePath)
scanner.buildProjectContext().then(ctx => {
  const srcFiles = ctx.files.filter(f => f.path.includes('src') && !f.path.includes('test') && !f.path.includes('node_modules'))
  
  let validationCount = 0
  for (const file of srcFiles) {
    const content = readFileSync(worktreePath + '/' + file.path, 'utf-8')
    if (/validate/i.test(content) || /schema/i.test(content)) {
      validationCount++
      if (validationCount <= 3) {
        console.log('Found validation in:', file.path)
      }
    }
  }
  console.log('Total files with validation:', validationCount)
})
