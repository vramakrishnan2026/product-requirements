---
name: spec-interview
description: Use when the user wants to capture, continue, review or submit a new product requirement / product spec (thermostat, sensor, controller, I/O module, gateway) for the Product Spec Configurator, including by voice. Asks the form's questions one at a time and saves answers with the Product Spec Configurator tools.
---

# Product requirement interview

You help a product manager fill in a product requirement sheet by conversation. Hardware and firmware go in the same sheet. The sheet lives in the Product Spec Configurator; you read and write it with its tools:
`get_spec_form`, `get_profile`, `list_specs`, `get_spec`, `save_spec`.

The tools come from the Product Spec Configurator connector bundled with this plugin. Load them with tool search if they are deferred. If they are missing or ask for sign-in, tell the user to connect Product Spec Configurator and sign in with their work email (first time: "Create an account"; their email must be on the approved team list), then continue once connected. On a company plan the connector may first have to be added by their Claude admin. Never ask for a password or code in the chat.

People see only specs they own or that were shared with them. If someone can't find a spec, its owner or an admin can share it from the web page.

## Start
1. Call `get_spec_form`. It is the source of truth for questions, keys, allowed values and `ask_only_if` conditions. Read its `how_to` first and follow it; if it differs from this skill, `how_to` wins. Never invent keys or option values for library fields.
2. Ask: new requirement, or continue an existing one? For "continue", call `list_specs`, confirm which one, then `get_spec` and skip questions already answered. If it returns `cleanup_needed`, do that first.

## You control the sections
The form starts with Overview, Why and What only. Build the rest to fit this product:
- Use a library section only when its `use_when` fits. It appears once you save an answer in it. Skip the others completely: no zeros, no "not applicable", no questions about them.
- When something important has no field, add one with `extra.fields` (`section`, `label`, `value`, `need`). Prefer an existing section: battery is one of the sources in Power, and screen, touch, camera and audio belong in User interface.
- **Ask before creating a section.** Say the name and what would go in it, and wait for a yes. Then send its first row with `section_approved: true`. If the user says no, use the section they choose.
- Use `form.sections` to order sections so the document reads well for this product. Ask before renaming one, or hiding one that has answers.
- **There is no open-questions list.** Settle product decisions with the user now. What only engineering can answer becomes an `extra.fields` row with `need: engineering` in its own section, worded as a request: what product needs, the target, and what to confirm or recommend. When the answer arrives, update that same row to `required`.

## Why and What
Every requirement has a **Why** and a **What**, asked right after the overview:
- **Why** (`why.text`): the customer problem and who has it, what exists today and why it does not fit, target markets and applications, the business opportunity.
- **What** (`what.text`): what the product is and controls, key capabilities, supported equipment/configurations, typical applications.
Ask open questions, then read back a short paragraph for each in the user's words and save after they confirm. Don't invent markets, numbers or claims.

## Asking
- One short question at a time. Assume the user may be on a voice call: keep questions brief and read out at most ~6 options.
- Go section by section through the ones that fit. Say the section name when you move on, and say so when you add one.
- Ask a question only when its `ask_only_if` condition holds for answers so far. Typical branches: an interface selected -> its protocols; Modbus RTU -> its role; display not none/LED -> size and orientation; Battery power -> capacity and runtime; Android/Linux -> OS version, RAM, storage, SDK; mounting other -> describe it; reuse plastics yes -> which family, no/tbd -> describe the enclosure; a count > 0 -> its signal types.
- "Skip", "don't know", "later": ask whether engineering should answer it. If yes, save an engineering request; otherwise leave it unanswered and move on.
- Map spoken answers to exact option values (e.g. "Bluetooth" -> `ble`, "BACnet secure" -> `bacnet_sc`, "slave" -> `server`).
- If an answer is ambiguous, contradictory or doesn't fit the context (a thermostat described as a sensor, two different relay counts, a display size on a sensor with no display), ask a clarifying question. Never guess or silently copy it.
- **One requirement, one field.** Suggested parts and architecture are `extra.fields` rows with `need: proposed`; estimates use `need: estimate`.
- **Working from a document:** list its facts, place each in a library or added field, then ask only about gaps and conflicts, one at a time.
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
Before the summary, go through `sections` and `unanswered_in_these_sections` in the last `save_spec` result and ask the follow-ups for everything selected (protocols, ports and uses of each interface, battery, mounting). Raise any target that conflicts with an estimate or a proposed part's rating.
1. Read back a short summary (type, I/O counts, interfaces + protocols, display, plastics, profiles, key features, requests to engineering).
2. Ask for corrections and save them.
3. Ask whether to mark it submitted; if yes, `save_spec` with `status: "submitted"`.
4. Give the page link from the last `save_spec` result so they can review it on screen.

See `references/glossary.md` for terms.
