/**
 * Pure example-argument generation for the trial console's read-only input
 * schema view.
 *
 * @module dsh-mcp-panel/test/schema-example
 */

import { describe, expect, it } from 'vitest'
import { exampleFromSchema } from '../src/client/schema-example.ts'

describe('exampleFromSchema', () => {
  it('builds object properties recursively and honors examples, defaults, enums, and arrays', () => {
    expect(exampleFromSchema({
      type: 'object',
      properties: {
        query: { type: 'string', examples: ['hello'] },
        limit: { type: 'integer', default: 10 },
        mode: { enum: ['fast', 'safe'] },
        tags: { type: 'array', items: { type: 'string' } },
        flag: { type: 'boolean' },
        nested: { oneOf: [{ type: 'number' }, { type: 'string' }] },
      },
    })).toEqual({
      query: 'hello',
      limit: 10,
      mode: 'fast',
      tags: [''],
      flag: false,
      nested: 0,
    })
  })

  it('returns an object for a property-less object and tolerates hostile input', () => {
    expect(exampleFromSchema({ type: 'object' })).toEqual({})
    expect(exampleFromSchema(null)).toEqual({})
    expect(exampleFromSchema([])).toEqual({})
    expect(exampleFromSchema('not a schema')).toEqual({})
  })
})
