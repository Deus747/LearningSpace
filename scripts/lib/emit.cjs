'use strict';
/** Serialisers for generated artefacts: YAML (strings always double-quoted) and Lua tables. */

function yamlScalar(value) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value === null || value === undefined) return 'null';
  throw new TypeError(`unsupported YAML scalar: ${typeof value}`);
}

const isContainer = (v) => v !== null && typeof v === 'object';
const isEmpty = (v) => (Array.isArray(v) ? v.length === 0 : Object.keys(v).length === 0);

/** Lines for `value` at indentation 0. Objects and arrays nest by two spaces. */
function yamlLines(value) {
  const out = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isContainer(item) && !isEmpty(item)) {
        const sub = yamlLines(item);
        out.push(`- ${sub[0]}`);
        for (const line of sub.slice(1)) out.push(`  ${line}`);
      } else if (isContainer(item)) {
        out.push(Array.isArray(item) ? '- []' : '- {}');
      } else {
        out.push(`- ${yamlScalar(item)}`);
      }
    }
    return out;
  }
  for (const [key, v] of Object.entries(value)) {
    if (isContainer(v) && !isEmpty(v)) {
      out.push(`${key}:`);
      for (const line of yamlLines(v)) out.push(`  ${line}`);
    } else if (isContainer(v)) {
      out.push(`${key}: ${Array.isArray(v) ? '[]' : '{}'}`);
    } else {
      out.push(`${key}: ${yamlScalar(v)}`);
    }
  }
  return out;
}

function toYaml(value) {
  return yamlLines(value).join('\n') + '\n';
}

function luaString(s) {
  return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';
}

function luaKey(k) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `[${luaString(k)}]`;
}

function toLua(value, depth) {
  const level = depth || 0;
  const pad = '  '.repeat(level);
  const inner = '  '.repeat(level + 1);
  if (Array.isArray(value)) {
    if (value.length === 0) return '{}';
    return '{\n' + value.map((v) => `${inner}${toLua(v, level + 1)}`).join(',\n') + `\n${pad}}`;
  }
  if (isContainer(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) return '{}';
    return '{\n' + keys.map((k) => `${inner}${luaKey(k)} = ${toLua(value[k], level + 1)}`).join(',\n') + `\n${pad}}`;
  }
  if (typeof value === 'string') return luaString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return 'nil';
}

module.exports = {toYaml, toLua, yamlScalar, luaString};
