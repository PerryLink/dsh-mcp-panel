/**
 * Small, deterministic example generator for MCP input JSON Schemas. It is a
 * review aid, not a validator: the official tool pipeline remains the only
 * authority over what a server accepts.
 *
 * @module dsh-mcp-panel/client/schema-example
 */

/** Build one JSON value that demonstrates the shape of a schema. */
export function exampleFromSchema(schema: unknown): unknown {
  if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) return {}
  const node = schema as Record<string, unknown>
  if (Array.isArray(node['examples']) && node['examples'].length > 0) return node['examples'][0]
  if ('default' in node) return node['default']
  if (Array.isArray(node['enum']) && node['enum'].length > 0) return node['enum'][0]
  if (node['const'] !== undefined) return node['const']
  for (const branch of ['oneOf', 'anyOf'] as const) {
    const choices = node[branch]
    if (Array.isArray(choices) && choices.length > 0) return exampleFromSchema(choices[0])
  }
  if (Array.isArray(node['allOf'])) {
    const merged: Record<string, unknown> = {}
    for (const part of node['allOf']) {
      const value = exampleFromSchema(part)
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) Object.assign(merged, value)
    }
    return merged
  }
  const type = node['type']
  const types = Array.isArray(type) ? type : [type]
  if (types.includes('object') || node['properties'] !== undefined) {
    const properties = node['properties']
    if (typeof properties !== 'object' || properties === null || Array.isArray(properties)) return {}
    const output: Record<string, unknown> = {}
    for (const [name, property] of Object.entries(properties as Record<string, unknown>)) {
      output[name] = exampleFromSchema(property)
    }
    return output
  }
  if (types.includes('array')) {
    const items = node['items']
    return items === undefined ? [] : [exampleFromSchema(items)]
  }
  if (types.includes('boolean')) return false
  if (types.includes('integer') || types.includes('number')) return 0
  if (types.includes('null')) return null
  return ''
}
