-- Theorem-style blocks, collapsible proofs, quizzes and flashcards.
local util = require("util")
local M = {}

-- kind -> {label shown, counter group (nil = unnumbered)}
M.KINDS = {
  definition  = {label = "Definition", group = "definition"},
  theorem     = {label = "Theorem", group = "result"},
  lemma       = {label = "Lemma", group = "result"},
  proposition = {label = "Proposition", group = "result"},
  corollary   = {label = "Corollary", group = "result"},
  example     = {label = "Example", group = "example"},
  algorithm   = {label = "Algorithm", group = "algorithm"},
  remark      = {label = "Remark"},
  intuition   = {label = "Intuition"},
  pitfall     = {label = "Failure mode"},
  result      = {label = "Result"},
}

M.PROOFS = {
  proof      = {title = "Proof", qed = true},
  derivation = {title = "Derivation", qed = false},
  solution   = {title = "Solution", qed = true},
}

function M.kind_of(div)
  for _, c in ipairs(div.classes) do
    if M.KINDS[c] then return c end
  end
  return nil
end

function M.proof_of(div)
  for _, c in ipairs(div.classes) do
    if M.PROOFS[c] then return c end
  end
  return nil
end

-- Assign numbers in document order; returns labels[id] = "Theorem 2".
function M.number(state, kind)
  local info = M.KINDS[kind]
  if not info.group then return info.label end
  state.counters[info.group] = (state.counters[info.group] or 0) + 1
  return info.label .. " " .. state.counters[info.group]
end

function M.block(div, kind, label, content)
  local out = pandoc.List()
  local id = div.identifier ~= "" and (' id="' .. util.esc(div.identifier) .. '"') or ""
  local title = div.attributes["title"]
  local head = '<div class="ls-block-head"><span class="ls-block-kind">' .. util.esc(label) .. "</span>"
  if title and title ~= "" then
    head = head .. '<span class="ls-block-title">' .. util.esc(title) .. "</span>"
  end
  head = head .. "</div>"
  out:insert(util.raw('<div class="ls-block ls-' .. kind .. '"' .. id .. ">" .. head .. '<div class="ls-block-body">'))
  out:extend(content)
  out:insert(util.raw("</div></div>"))
  return out
end

function M.proof(div, kind, content)
  local info = M.PROOFS[kind]
  local title = div.attributes["title"] or info.title
  local open = (div.attributes["open"] == "true") and " open" or ""
  local id = div.identifier ~= "" and (' id="' .. util.esc(div.identifier) .. '"') or ""
  local out = pandoc.List()
  out:insert(util.raw('<details class="ls-proof ls-proof-' .. kind .. '"' .. id .. open ..
    "><summary>" .. util.esc(title) .. '</summary><div class="ls-proof-body">'))
  local blocks = pandoc.List(content)
  if info.qed and #blocks > 0 then
    local last = blocks[#blocks]
    if last.t == "Para" or last.t == "Plain" then
      last.content:insert(pandoc.RawInline("html", '<span class="ls-qed" aria-hidden="true">\u{220E}</span>'))
    else
      blocks:insert(util.raw('<p><span class="ls-qed" aria-hidden="true">\u{220E}</span></p>'))
    end
  end
  out:extend(blocks)
  out:insert(util.raw("</div></details>"))
  return out
end

-- ```json inside ::: {.quiz} / ::: {.flashcards}  ->  the markup quiz.js mounts.
function M.quiz(div, cls)
  local json
  for _, b in ipairs(div.content) do
    if b.t == "CodeBlock" then json = b.text break end
  end
  if not json then
    util.warn("." .. cls .. " block needs a ```json code block")
    return nil
  end
  json = json:gsub("</", "<\\/")
  local title = div.attributes["title"] or ""
  return util.raw('<div class="lab-' .. cls .. '" data-title="' .. util.esc(title) ..
    '"><script type="application/json">' .. json .. "</script></div>")
end

return M
