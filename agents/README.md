# Agent call scripts (optional)

The voice API doesn't share an agent's script, training or actions, so clients can't see them automatically.
To show a script on an agent's **Call script** tab, add a Markdown file here:

- `agents/<agent-name>.md`, for example `agents/kavya.md` (lowercase, spaces become `-`), or
- `agents/<agent-id>.md`, for example `agents/a5a8723d-f88b-4aad-9fbd-a4ff31597eae.md`

The easiest way to fill it: open the agent in the voice platform → **Call script** → **Copy / paste**, then tidy it into this format.

```markdown
Opens with: హలో అండి, {Lead Name} తో మాట్లాడుతున్నానా?

## Orient & Context
What the agent says first…

## Qualify Need
…

## FAQs
Q: What are your timings?  A: We're open 9am to 6pm, Monday to Saturday.

## When the call ends
If they clearly say they're not interested, thank them and end the call warmly.
```

- The text before the first `##` is the opening line.
- Each `##` heading becomes a numbered step.
- A heading containing "FAQ" is shown as questions and answers (`Q: … A: …`, one per line).
- A heading containing "call ends" is shown separately.
- `{Lead Name}` is shown as a highlighted variable.

Only put here what you're happy for the client to read.
