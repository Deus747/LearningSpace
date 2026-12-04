-- Learning Lab authoring filter (runs at the pre-ast stage so it sees raw divs before Quarto's own
-- theorem/proof handling). Vocabulary and behaviour are documented in docs/AUTHORING.md.
--
--   ::: {.definition title="..."} / .theorem / .lemma / .proposition / .corollary / .example / .algorithm
--   ::: {.remark} / .intuition / .pitfall / .result            themed blocks (numbered where conventional)
--   ::: {.proof} / .derivation / .solution                     collapsible; place under the formula
--   ::: {.diagram module="track/name" title="..."}             executable diagram frame
--   ::: {.quiz} / ::: {.flashcards}   containing a ```json block
--   [](#id)                                                    becomes "Theorem 2" / "Figure 1"
local dir = (PANDOC_SCRIPT_FILE or ""):gsub("\\", "/"):match("(.*/)") or "./"
package.path = dir .. "ls/?.lua;" .. package.path

local util = require("util")
local blocks = require("blocks")
local figures = require("figures")
local page = require("page")

local function convert(list, state)
  local out = pandoc.List()
  for _, b in ipairs(list) do
    if b.t == "Div" then
      local kind = blocks.kind_of(b)
      local proof = blocks.proof_of(b)
      if kind then
        local label = blocks.number(state, kind)
        if b.identifier ~= "" then state.labels[b.identifier] = label end
        out:extend(blocks.block(b, kind, label, convert(b.content, state)))
      elseif proof then
        out:extend(blocks.proof(b, proof, convert(b.content, state)))
      elseif util.has_class(b, "diagram") then
        state.figures = state.figures + 1
        local label = "Figure " .. state.figures
        if b.identifier ~= "" then state.labels[b.identifier] = label end
        local caption, fallback = figures.split(b)
        out:extend(figures.render(b, label, convert(caption, state), convert(fallback, state)))
      elseif util.has_class(b, "quiz") or util.has_class(b, "flashcards") then
        local cls = util.has_class(b, "quiz") and "quiz" or "flashcards"
        local r = blocks.quiz(b, cls)
        if r then out:insert(r) end
      else
        b.content = convert(b.content, state)
        out:insert(b)
      end
    elseif b.t == "Table" then
      out:insert(util.raw('<div class="ls-table">'))
      out:insert(b)
      out:insert(util.raw("</div>"))
    else
      out:insert(b)
    end
  end
  return out
end

function Pandoc(doc)
  if not quarto.doc.is_format("html") then return nil end

  local rel = util.doc_path()
  local root = util.root_prefix(rel)
  local info = page.identify(rel)
  local state = {counters = {}, labels = {}, figures = 0}

  local body = convert(doc.blocks, state)

  local strip = page.meta_strip(info, root)
  if strip then body:insert(1, strip) end
  for _, b in ipairs(page.footer(info, root)) do body:insert(b) end
  page.includes(info, root, rel)

  local result = pandoc.Pandoc(body, doc.meta)
  return result:walk({
    Link = function(l)
      if #l.content == 0 and l.target:sub(1, 1) == "#" then
        local label = state.labels[l.target:sub(2)]
        if label then
          l.content = {pandoc.Str(label)}
          return l
        end
        util.warn(rel .. ": unresolved reference " .. l.target)
      end
    end
  })
end
