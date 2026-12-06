import { RepoScanner } from './src/analysis/repo-scanner.js'

const worktreePath = '/tmp/task-factory-worktrees/main'

const scanner = new RepoScanner(worktreePath)
scanner.buildProjectContext().then(ctx => {
  const srcFiles = ctx.files.filter(f => f.path.includes('src') && !f.path.includes('test') && !f.path.includes('node_modules'))
  console.log('Src files:', srcFiles.length)
  console.log('Sample paths:', srcFiles.slice(0, 5).map(f => f.path))
})
