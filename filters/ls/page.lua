-- Page identity (from the path), the meta strip under the title, and the footer (prev/next, connections).
local util = require("util")
local catalog = require("catalog-data")
local M = {}

local function html_href(qmd)
  return (qmd:gsub("%.qmd$", ".html"))
end

function M.identify(rel)
  local t, s, c = rel:match("^([^/]+)/([^/]+)/([^/]+)%.qmd$")
  if t and catalog.tracks[t] then
    if c == "index" then return {kind = "section", track = t, section = s} end
    local path = t .. "/" .. s .. "/" .. c
    if catalog.concepts[path] then
      return {kind = "concept", track = t, path = path, data = catalog.concepts[path]}
    end
    util.warn(rel .. " is inside a track but is not listed in the catalog")
    return {kind = "unlisted", track = t}
  end
  local t2 = rel:match("^([^/]+)/index%.qmd$")
  if t2 and catalog.tracks[t2] then return {kind = "track", track = t2} end
  return {kind = "other"}
end

local function track_chip(root, id)
  local t = catalog.tracks[id]
  if not t then return "" end
  return '<a class="ls-chip ls-chip-track" style="--c:var(--ls-track-' .. id .. ')" href="' ..
    root .. html_href(t.href) .. '">' .. util.esc(t.short) .. "</a>"
end

local function concept_chip(root, path)
  local c = catalog.concepts[path]
  if not c then return "" end
  if c.status == "planned" then
    return '<span class="ls-chip is-planned" title="Planned">' .. util.esc(c.title) .. "</span>"
  end
  return '<a class="ls-chip" href="' .. root .. html_href(c.file) .. '">' .. util.esc(c.title) .. "</a>"
end

local function row(label, inner)
  return '<div class="ls-meta-row"><span class="ls-meta-label">' .. label .. "</span>" .. inner .. "</div>"
end

local STATUS = {published = "Published", draft = "Draft", planned = "Planned"}

-- Head includes shared by every page: runtime + root prefix, and the track accent.
function M.includes(info, root, rel)
  quarto.doc.include_text("after-body",
    '<script>window.__LS_ROOT=' .. string.format("%q", root) .. ';</script>' ..
    '<script src="' .. root .. 'assets/js/runtime/boot.js" defer></script>' ..
    '<script src="' .. root .. 'assets/js/runtime/layout.js" defer></script>')
  -- Restore remembered panel widths before first paint so the layout does not jump on every page load.
  quarto.doc.include_text("in-header",
    "<script>(function(){try{var s=document.documentElement.style,a=+localStorage.getItem('ls-sidebar-w'),b=+localStorage.getItem('ls-toc-w');" ..
    "if(a>=180&&a<=420)s.setProperty('--ls-sidebar-w',a+'px');if(b>=140&&b<=360)s.setProperty('--ls-toc-w',b+'px')}catch(e){}})()</script>")
  local title
  if info.track then
    title = catalog.tracks[info.track].title
  elseif rel:match("^system/") then
    title = "Authoring system"
  end
  local vars = {}
  if info.track then vars[#vars + 1] = "--ls-track:var(--ls-track-" .. info.track .. ")" end
  if title then
    vars[#vars + 1] = '--ls-sidebar-title:"' .. title:gsub("\\", "\\\\"):gsub('"', '\\"') .. '"'
  end
  if #vars > 0 then
    quarto.doc.include_text("in-header", "<style>:root{" .. table.concat(vars, ";") .. "}</style>")
  end
  if info.track then
    -- The "Topics" nav link is not the current page inside a track, so mark the section for the stylesheet.
    quarto.doc.include_text("in-header", "<script>document.documentElement.classList.add('ls-in-topic')</script>")
  end
end

function M.meta_strip(info, root)
  if info.kind ~= "concept" then return nil end
  local c = info.data
  local sec = catalog.sections[c.track .. "/" .. c.section]
  local ctx = track_chip(root, c.track)
  if sec then
    ctx = ctx .. '<a class="ls-chip" href="' .. root .. html_href(sec.href) .. '">' .. util.esc(sec.title) .. "</a>"
  end
  ctx = ctx .. '<span class="ls-badge is-' .. c.status .. '">' .. STATUS[c.status] .. "</span>" ..
    '<span class="ls-chip">' .. util.esc(catalog.levels[tostring(c.level)]) .. "</span>"
  for _, t in ipairs(c.tags or {}) do
    ctx = ctx .. '<span class="ls-tag">' .. util.esc(catalog.tags[t] or t) .. "</span>"
  end
  if c.minutes and c.minutes > 0 then
    ctx = ctx .. '<span class="ls-meta-note">' .. c.minutes .. " min read</span>"
  end
  local rows = {row("Context", ctx)}
  if #c.needs > 0 then
    local chips = {}
    for _, p in ipairs(c.needs) do chips[#chips + 1] = concept_chip(root, p) end
    rows[#rows + 1] = row("Prerequisites", table.concat(chips))
  end
  if #c.also > 0 then
    local chips = {}
    for _, t in ipairs(c.also) do chips[#chips + 1] = track_chip(root, t) end
    rows[#rows + 1] = row("Also used in", table.concat(chips))
  end
  return util.raw('<div class="ls-meta">' .. table.concat(rows) .. "</div>")
end

function M.footer(info, root)
  if info.kind ~= "concept" then return {} end
  local c = info.data
  local out = {}

  local links = {}
  local function link(path, cls, label)
    local d = catalog.concepts[path]
    if not d then return end
    links[#links + 1] = '<a class="ls-pn-link ' .. cls .. '" href="' .. root .. html_href(d.file) ..
      '"><span>' .. label .. "</span><strong>" .. util.esc(d.title) .. "</strong></a>"
  end
  if c.prev then link(c.prev, "is-prev", "Previous") end
  if c.next then link(c.next, "is-next", "Next") end
  if #links > 0 then
    out[#out + 1] = util.raw('<nav class="ls-pn" aria-label="Neighbouring concepts">' .. table.concat(links) .. "</nav>")
  end

  local rows = {}
  if #c.leadsTo > 0 then
    local chips = {}
    for _, p in ipairs(c.leadsTo) do chips[#chips + 1] = concept_chip(root, p) end
    rows[#rows + 1] = row("Leads to", table.concat(chips))
  end
  if #rows > 0 then
    out[#out + 1] = util.raw('<div class="ls-connections"><p class="ls-connections-title">Connections</p>' ..
      table.concat(rows) .. "</div>")
  end
  return out
end

return M
