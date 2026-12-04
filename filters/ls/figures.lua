-- ::: {.diagram module="track/name" title="..." height="360"} -> the figure frame the runtime mounts into.
local util = require("util")
local M = {}

local RESERVED = {id = true, class = true, title = true, module = true, height = true}

-- Splits a .diagram div into caption blocks and the optional ::: {.fallback} blocks.
function M.split(div)
  local caption, fallback = pandoc.List(), pandoc.List()
  for _, b in ipairs(div.content) do
    if b.t == "Div" and util.has_class(b, "fallback") then
      fallback:extend(b.content)
    else
      caption:insert(b)
    end
  end
  return caption, fallback
end

function M.render(div, label, caption, fallback)
  local module = div.attributes["module"]
  local title = div.attributes["title"] or ""
  local out = pandoc.List()
  if not module or module == "" then
    util.warn("a .diagram block has no module=\"...\" attribute")
    out:insert(util.raw('<div class="ls-stage is-error">Diagram error: missing module attribute.</div>'))
    return out
  end

  local props = {}
  for k, v in pairs(div.attributes) do
    if not RESERVED[k] then props[k] = v end
  end
  local id = div.identifier ~= "" and (' id="' .. util.esc(div.identifier) .. '"') or ""
  local style = ""
  local h = tonumber(div.attributes["height"])
  if h then style = ' style="--ls-fig-min:' .. h .. 'px"' end

  out:insert(util.raw(
    '<figure class="ls-figure"' .. id .. ' data-diagram="' .. util.esc(module) .. '" data-props="' ..
    util.esc(util.json_flat(props)) .. '"' .. style .. ">" ..
    '<div class="ls-figure-head"><span class="ls-figure-num">' .. util.esc(label) .. "</span>" ..
    (title ~= "" and ('<span class="ls-figure-title">' .. util.esc(title) .. "</span>") or "") .. "</div>" ..
    '<div class="ls-stage lab is-loading" role="group" aria-label="' .. util.esc(title ~= "" and title or label) .. '"></div>'))
  if #fallback > 0 then
    out:insert(util.raw('<noscript><div class="ls-fallback">'))
    out:extend(fallback)
    out:insert(util.raw("</div></noscript>"))
  end
  if #caption > 0 then
    out:insert(util.raw('<figcaption class="ls-figure-caption">'))
    out:extend(caption)
    out:insert(util.raw("</figcaption>"))
  end
  out:insert(util.raw("</figure>"))
  return out
end

return M
