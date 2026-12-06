import { describe, it, expect, beforeEach, afterEach } from 'bun:test'

describe('State Lifecycle', () => {
  type StateHook<T> = {
    beforeTransition?: (state: T, action: string) => void | Promise<void>
    afterTransition?: (state: T, action: string) => void | Promise<void>
  }

  interface LifecycleMiddleware<T> {
    name: string
    beforeAll?: (action: string, state: T) => void | Promise<void>
    afterAll?: (action: string, state: T) => void | Promise<void>
  }

  class StateManager<T> {
    private middlewares: LifecycleMiddleware<T>[] = []
    private hooks: StateHook<T> | null = null

    use(hook: StateHook<T>): void {
      this.hooks = hook
    }

    addMiddleware(middleware: LifecycleMiddleware<T>): void {
      this.middlewares.push(middleware)
    }

    async transition(state: T, action: string): Promise<T> {
      for (const mw of this.middlewares) {
        if (mw.beforeAll) await mw.beforeAll(action, state)
      }
      if (this.hooks?.beforeTransition) await this.hooks.beforeTransition(state, action)
      const newState = { ...state }
      if (this.hooks?.afterTransition) await this.hooks.afterTransition(newState, action)
      for (const mw of this.middlewares) {
        if (mw.afterAll) await mw.afterAll(action, newState)
      }
      return newState
    }
  }

  describe('StateManager', () => {
    it('should call beforeTransition hook with correct state', async () => {
      let receivedState: { count: number } | null = null
      const manager = new StateManager<{ count: number }>
      manager.use({
        beforeTransition: (state, action) => {
          receivedState = state
        }
      })
      await manager.transition({ count: 0 }, 'increment')
      expect(receivedState?.count).toBe(0)
    })

    it('should call afterTransition hook with copied state', async () => {
      let receivedState: { count: number } | null = null
      const manager = new StateManager<{ count: number }>
      manager.use({
        afterTransition: (state, action) => {
          receivedState = state
        }
      })
      const result = await manager.transition({ count: 0 }, 'increment')
      expect(receivedState?.count).toBe(0)
      expect(result.count).toBe(0)
    })

    it('should run middlewares before and after transition', async () => {
      const calls: string[] = []
      const manager = new StateManager<{ count: number }>
      manager.addMiddleware({
        name: 'test-middleware',
        beforeAll: () => calls.push('before'),
        afterAll: () => calls.push('after')
      })
      await manager.transition({ count: 0 }, 'action')
      expect(calls).toEqual(['before', 'after'])
    })
  })

  describe('LifecycleMiddleware', () => {
    it('should define middleware hooks', () => {
      const middleware: LifecycleMiddleware<{ count: number }> = {
        name: 'logger',
        beforeAll: (action, state) => console.log('Before:', action, state),
        afterAll: (action, state) => console.log('After:', action, state)
      }
      expect(middleware.name).toBe('logger')
    })
  })
})
