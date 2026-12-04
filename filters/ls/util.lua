-- Small helpers shared by the filter modules.
local M = {}

function M.esc(s)
  s = tostring(s or "")
  s = s:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;")
  return s
end

-- Minimal JSON encoder for a flat table of string values (diagram props).
function M.json_flat(t)
  local keys = {}
  for k in pairs(t) do keys[#keys + 1] = k end
  table.sort(keys)
  local parts = {}
  for _, k in ipairs(keys) do
    local v = tostring(t[k])
    v = v:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", "\\n"):gsub("\r", "\\r"):gsub("\t", "\\t")
    parts[#parts + 1] = '"' .. k:gsub('"', '\\"') .. '":"' .. v .. '"'
  end
  return "{" .. table.concat(parts, ",") .. "}"
end

function M.has_class(el, name)
  for _, c in ipairs(el.classes) do
    if c == name then return true end
  end
  return false
end

function M.raw(html)
  return pandoc.RawBlock("html", html)
end

function M.warn(msg)
  io.stderr:write("[ls] WARNING: " .. msg .. "\n")
end

-- Repository-relative path of the document being rendered, with forward slashes.
function M.doc_path()
  local input = (quarto.doc.input_file or ""):gsub("\\", "/")
  local proj = (quarto.project.directory or ""):gsub("\\", "/")
  if proj ~= "" and input:sub(1, #proj):lower() == proj:lower() then
    input = input:sub(#proj + 2)
  end
  return input
end

-- "../" repeated once per directory level, so assets resolve from any page.
function M.root_prefix(rel)
  local _, n = rel:gsub("/", "")
  return string.rep("../", n)
end

return M
