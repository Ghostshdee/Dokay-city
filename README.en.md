# Dokay City

**Your AI agents live in a Mongolian ger town.** Each ger (yurt) owns one kind
of work. Give the city a task and the right agent picks it up: its ger lights
up and smoke rises from the chimney. Before any file changes, the Guards' ger
reviews the plan and asks for your approval.

It runs on your own computer and is open source. The interface is in Mongolian.

![Dokay City map](docs/images/khot.png)

## Quick start

Requires [Node.js 24](https://nodejs.org) or newer.

```bash
git clone https://github.com/Ghostshdee/Dokay-city.git dokay-city
cd dokay-city
npm install
npm start
```

Open `http://127.0.0.1:3000`. On Windows you can double-click `start.cmd`.

The city starts **empty**: no past tasks, notes or numbers. It also starts in
**demo mode**, which needs no account and no API key and costs nothing. Answers
come from a small script, and the interface says so.

## Who does what

| Ger | Duty | Agents |
|---|---|---|
| Book ger | Keeps knowledge findable: notes, research, documents | 6 |
| Smiths' ger | Designs, writes, debugs and tests code | 4 |
| Council ger | Splits large work into steps and sees it through | 3 |
| Merchants' ger | What to offer, to whom, and how | 4 |
| Treasury ger | Income, spending, budget and risk in numbers | 4 |
| School ger | Writes and reviews the skills agents use | 5 |
| Guards' ger | Reviews every change. Nothing changes without approval | 2 |
| Great ger | The city's centre and its historian | 1 |

## How an agent works

An agent sleeps until you give it a task and stops when the task is done.

1. **Route.** Keywords choose the agent, or you pick one.
2. **Study.** The agent can only read.
3. **Plan.** If files must change, it writes a plan and stops.
4. **Review.** Code checks the paths. Then the night guard, Manaach, checks the plan.
5. **You decide.** Reject it and nothing changes.
6. **Apply.** The agent writes only inside its own allowed folders.
7. **Compare.** The real changes are compared with the plan and logged.

## The only history it carries

The city has no history of its own. Its names, its five rules and its library
come from one book, *The Secret History of the Mongols* (13th century). Agents
are named after its people and offices, and each name shows the section it comes
from. `skills/nuuts-tovchoo/` holds an original, section-numbered summary of all
12 chapters, written in Mongolian for this project. No modern translation was
copied. Ask Shikhikhutag in the Great ger and he answers with section numbers,
even in demo mode.

## Connect a real engine

The city never asks for an API key. It runs the CLI you are already signed in
to: Claude Code or Codex. Install one, sign in, then switch to **Бодит** (real)
on the **Тохиргоо** (Settings) page. Every task then uses your own plan or
credits. To work on your own files, copy a project into
`data/workspace/projects/` or set `workspace` in `config/city.local.json`.

## Safety in short

The server listens on `127.0.0.1` only. Web access, shell commands and
automatic apply are off by default. Once you connect a real engine, the files
your agents read are sent to Anthropic or OpenAI, so do not connect a folder
that holds secrets. An agent that is allowed to run commands can run code with
your user's rights. Details (in Mongolian): [docs/security.md](docs/security.md)

## Make it yours

Gers, names, colours, agents and permissions are plain JSON in `config/`. The
map and the pixel characters are SVG drawn in code, so new agents need no new
art. The guides in [docs/](docs) are in Mongolian. Help with translation is
welcome.

## License

Code, skills, pixel characters and the map: [MIT](LICENSE). The 8 ger interior
images are AI-generated and have
[separate terms](apps/web/public/ger/README.md). See also
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Claude is a trademark of Anthropic and Codex is a trademark of OpenAI. This
project is not affiliated with either company.
