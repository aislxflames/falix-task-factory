import { describe, it, expect, beforeEach, afterEach } from 'bun:test'

describe('Event Hook Integration', () => {
  type EventHandler<T = unknown> = (event: T) => void | Promise<void>

  interface EventHook<T = unknown> {
    before?: (event: T) => void | Promise<void>
    after?: (event: T) => void | Promise<void>
  }

  class EventBus {
    private handlers: Map<string, EventHandler[]> = new Map()
    private hooks: Map<string, EventHook> = new Map()

    on<T>(event: string, handler: EventHandler<T>): void {
      if (!this.handlers.has(event)) {
        this.handlers.set(event, [])
      }
      this.handlers.get(event)!.push(handler as EventHandler)
    }

    useHook<T>(event: string, hook: EventHook<T>): void {
      this.hooks.set(event, hook as EventHook)
    }

    async emit<T>(event: string, data: T): Promise<void> {
      const hooks = this.hooks.get(event)
      if (hooks?.before) await hooks.before(data)
      const handlers = this.handlers.get(event) || []
      for (const handler of handlers) {
        await handler(data)
      }
      if (hooks?.after) await hooks.after(data)
    }
  }

  describe('EventBus', () => {
    it('should register and call handlers', async () => {
      const bus = new EventBus()
      let received: string | null = null
      bus.on('test', (data: string) => { received = data })
      await bus.emit('test', 'hello')
      expect(received).toBe('hello')
    })

    it('should call before and after hooks', async () => {
      const bus = new EventBus()
      const order: string[] = []
      bus.useHook('test', {
        before: () => order.push('before'),
        after: () => order.push('after')
      })
      bus.on('test', () => order.push('handler'))
      await bus.emit('test', {})
      expect(order).toEqual(['before', 'handler', 'after'])
    })

    it('should work with async handlers', async () => {
      const bus = new EventBus()
      let resolved = false
      bus.on('async', async () => { await new Promise(r => setTimeout(r, 10)); resolved = true })
      await bus.emit('async', {})
      expect(resolved).toBe(true)
    })
  })

  describe('EventHandler type', () => {
    it('should accept compatible function', () => {
      const handler: EventHandler<{ id: number }> = (e) => { return e.id }
      expect(typeof handler).toBe('function')
    })
  })
})
