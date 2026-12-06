import { RepoScanner } from './src/analysis/repo-scanner.js'
import { ContextBuilder } from './src/analysis/context-builder.js'

const worktreePath = '/tmp/task-factory-worktrees/main'

const scanner = new RepoScanner(worktreePath)
scanner.buildProjectContext().then(ctx => {
  console.log('Files found:', ctx.files.length)

  const builder = new ContextBuilder(ctx, worktreePath)
  const opportunities = builder.identifyFeatureOpportunities()

  console.log('Opportunities found:', opportunities.length)
  console.log('Opportunity types:', opportunities.map(o => o.featureType))
})