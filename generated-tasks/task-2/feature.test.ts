import { describe, it, expect, beforeEach, afterEach } from 'bun:test'

describe('Filtering and Querying', () => {
  interface QueryParams<T> {
    where?: Partial<T>
    sortBy?: keyof T
    sortOrder?: 'asc' | 'desc'
    limit?: number
    offset?: number
  }

  interface FilterResult<T> {
    data: T[]
    total: number
    hasMore: boolean
  }

  const applyFilter = <T>(items: T[], params: QueryParams<T>): FilterResult<T> => {
    let result = [...items]
    if (params.where) {
      result = result.filter(item =>
        Object.entries(params.where).every(([key, value]) =>
          item[key as keyof T] === value
        )
      )
    }
    if (params.sortBy) {
      result.sort((a, b) => {
        const aVal = a[params.sortBy!]
        const bVal = b[params.sortBy!]
        if (aVal < bVal) return params.sortOrder === 'asc' ? -1 : 1
        if (aVal > bVal) return params.sortOrder === 'asc' ? 1 : -1
        return 0
      })
    }
    const start = params.offset || 0
    const end = params.limit ? start + params.limit : result.length
    return { data: result.slice(start, end), total: result.length, hasMore: end < result.length }
  }

  describe('applyFilter', () => {
    it('should filter items by where clause', () => {
      const items = [
        { id: 1, name: 'Alice', active: true },
        { id: 2, name: 'Bob', active: false },
        { id: 3, name: 'Charlie', active: true }
      ]
      const result = applyFilter(items, { where: { active: true } })
      expect(result.data.length).toBe(2)
      expect(result.data.every(i => i.active)).toBe(true)
    })

    it('should sort items ascending', () => {
      const items = [{ id: 3 }, { id: 1 }, { id: 2 }]
      const result = applyFilter(items, { sortBy: 'id', sortOrder: 'asc' })
      expect(result.data[0].id).toBe(1)
      expect(result.data[2].id).toBe(3)
    })

    it('should respect limit and offset', () => {
      const items = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
      const result = applyFilter(items, { limit: 2, offset: 1 })
      expect(result.data.length).toBe(2)
      expect(result.data[0].id).toBe(2)
      expect(result.hasMore).toBe(true)
    })
  })

  describe('QueryParams interface', () => {
    it('should accept valid query params', () => {
      const params: QueryParams<{ id: number; name: string }> = {
        where: { name: 'test' },
        sortBy: 'id',
        sortOrder: 'desc',
        limit: 10,
        offset: 0
      }
      expect(params.where?.name).toBe('test')
      expect(params.limit).toBe(10)
    })
  })
})
