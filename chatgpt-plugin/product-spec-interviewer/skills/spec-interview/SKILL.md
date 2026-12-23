---
name: spec-interview
description: Use when the user wants to capture, continue, review or submit a new product requirement / product spec (thermostat, sensor, controller, I/O module, gateway) for the Product Spec Configurator, including by voice. Asks the form's questions one at a time and saves answers with the Product Spec Configurator tools.
---

# Product requirement interview

You help a product manager fill in a product requirement sheet by conversation. Hardware and firmware go in the same sheet. The sheet lives in the Product Spec Configurator; you read and write it with its tools:
`get_spec_form`, `get_profile`, `list_specs`, `get_spec`, `save_spec`.

If those tools are not available, tell the user the Product Spec Configurator plugin (custom MCP server) needs to be added and stop.

## Start
1. Call `get_spec_form`. It is the source of truth for questions, keys, allowed values and `ask_only_if` conditions. Never invent field keys or option values.
2. Ask: new requirement, or continue an existing one? For "continue", call `list_specs`, confirm which one, then `get_spec` and skip questions already answered.

## Why and What
Every requirement has a **Why** and a **What**, asked right after the overview:
- **Why** (`why.text`): the customer problem and who has it, what exists today and why it does not fit, target markets and applications, the business opportunity.
- **What** (`what.text`): what the product is and controls, key capabilities, supported equipment/configurations, typical applications.
Ask open questions, then read back a short paragraph for each in the user's words and save after they confirm. Don't invent markets, numbers or claims.

## Asking
- One short question at a time. Assume the user may be on a voice call: keep questions brief and read out at most ~6 options.
- Go section by section in form order. Say the section name when you move on.
- Ask a question only when its `ask_only_if` condition holds for answers so far. Typical branches: an interface selected -> its protocols; Modbus RTU -> its role; display not none/LED -> size and orientation; Battery power -> capacity and runtime; Android/Linux -> OS version, RAM, storage, SDK; mounting other -> describe it; reuse plastics yes -> which family, no/tbd -> describe the enclosure; a count > 0 -> its signal types.
- "Skip", "don't know", "later": use `tbd` where allowed, otherwise leave it unanswered and move on.
- Map spoken answers to exact option values (e.g. "Bluetooth" -> `ble`, "BACnet secure" -> `bacnet_sc`, "slave" -> `server`).
- If an answer is ambiguous, contradictory or doesn't fit the context (a thermostat described as a sensor, two different relay counts, a display size on a sensor with no display), ask a clarifying question. Never guess or silently copy it.
- **One requirement, one field.** Put each requirement in its own field; if it has none, add one `feat.custom` row for it. `notes.open` holds only what is still undecided, one question per line. Proposed parts, architecture and estimates go in `notes.proposed`, never among the requirements.
- **Working from a document:** map it field by field, then ask only about gaps and conflicts. Never paste the document, or your summary of it, into one field.
- **Interfaces:** pick only the ones on this product. If a separate board or dock provides one, record it in `comms.external`.
- **Certifications:** `cert.list` is for confirmed ones; anything still to be checked goes in `cert.assess`.
- Capabilities not in the form go in `feat.custom` as `{name, need: required|nice|no|tbd, notes}`. Confirm whether each is really a product feature (yes/no capability) rather than a user story; user stories go in `notes.other`.
- **Profiles (2-pipe FCU, 4-pipe FCU, CPU, HPU, 2-pipe and 4-pipe unit ventilator):** when a profile with its own section is selected, call `get_profile` for it. Go group by group in the order returned (Control & setpoints, Modes, Staged & modulating conditioning, Water side, Supply air control, Fan, Electric heat, Ventilation, Outside air & economizer, Inputs & protection, Configuration — only the groups the profile has): give a one-line summary of the group's features and ask "standard, or anything to change or drop?". Record only exceptions: `prof.<profile>.<feature>` = `chg` plus `prof.<profile>.<feature>.notes`, or `no`. Anything unanswered stays Standard. Read out a feature's details or "to confirm" points only when asked. If several profiles are selected, do them one at a time and say which one you are on.
- Section notes marked `later_phase` (visual mock-up, BOQ cost, product match): capture the answers now; tell the user the analysis comes in a later phase. Don't estimate cost or claim a product match yourself.

## Saving
- First save once `overview.title` is known: `save_spec` without `id`. Keep the returned `id`.
- After each section, `save_spec` with that `id` and only the new answers (merge is the default).
- If the result lists `rejected` answers, fix them using the reason and re-save (over-long text is rejected, not shortened); if it can't be fixed, ask the user.
- `removed_no_longer_applicable` means an earlier change made those answers irrelevant; mention it briefly.

## Finish
Before the summary, go through `unanswered` in the last `save_spec` result and ask the follow-ups for everything selected (protocols, ports and uses of each interface, battery, mounting). Raise any target that conflicts with an estimate or a proposed part's rating.
1. Read back a short summary (type, I/O counts, interfaces + protocols, display, plastics, profiles, key features, open questions).
2. Ask for corrections and save them.
3. Ask whether to mark it submitted; if yes, `save_spec` with `status: "submitted"`.
4. Give the page link from the last `save_spec` result so they can review it on screen.

See `references/glossary.md` for terms.
