# Serenity Example Project

**The target standard for acceptance tests in Bloom projects.**

This project shows how Bloom writes acceptance tests: with the latest
[Serenity/JS](https://serenity-js.org/) (the Screenplay Pattern), on
[Vitest](https://vitest.dev), together with all of Bloom's own testing
packages. It shows how they fit together in one working test suite.

Use it as:

- **a reference** — how to model actors, abilities, interactions,
  questions, tasks and processes, and how Bloom's packages work together;
- **a starting point** — for a new acceptance test suite in a Bloom
  project, copy the setup (Vitest config, cast, Serenity setup, lint
  config, modes) and replace the ticketing system with your own;
- **a target** — for an existing suite: compare it with this project and
  move it closer, one step at a time.

It is kept up to date with the latest Serenity/JS and Bloom package
versions. If a new release or practice changes how we write acceptance
tests, it is adopted here first.

## Bloom packages used

| Package | What it does here |
| --- | --- |
| [`@bloom-group/serenity-scenario-context`](https://www.npmjs.com/package/@bloom-group/serenity-scenario-context) | Gives actors a type-safe, qualifier-aware place to remember scenario state, such as the ticket just raised. |
| [`@bloom-group/test-phase`](https://github.com/BloomTechNL/test-phase) | Splits every scenario into `Given`, `When` and `Then`. The phase is checked at runtime and by ESLint rules. |
| [`@bloom-group/serenity-process`](https://github.com/BloomTechNL/serenity-process) | Scenarios with several actors, each playing a role in a `Process`. |
| [`@bloom-group/serenity-vitest`](https://github.com/BloomTechNL/serenity-vitest) | Runs Serenity/JS on Vitest, with Serenity/JS reporting. |

Each package gets its own section below.

## The standard in short

What the project shows, and what we aim for in every Bloom acceptance test suite:

- **Screenplay all the way.** Specs only talk to actors. Everything an
  actor does is an interaction, task or process, and everything it checks
  is a question.
- **Given, When, Then.** One of each per scenario, with assertions only in
  `Then`, and a `Then` that only observes the system and never changes it.
- **State lives in the scenario context**, not in variables passed between
  steps: an interaction acts on the object in the spotlight, or one
  picked out by a qualifier.
- **One scenario, several ways to run it.** The same specs run fast in
  memory and through the real frontend and API. Abilities decide how an
  actor reaches the system, so specs and tasks don't need to know.
- **Set the scene fast, test the real path.** `Given` goes through the API;
  the `When` goes through the frontend if the actor can browse the web.
- **Find elements as users do:** by role and accessible name.
- **Rules are enforced, not just agreed.** Linting, type checking and the
  test suite run before every commit.

## Layout



- [`ticketing-system/`](ticketing-system) — a tiny in-memory "system under
  test": a support-desk API for registering agents, raising tickets,
  resolving them, and searching by subject.
- [`acceptance-tests/`](acceptance-tests) — the acceptance tests themselves,
  organised the Screenplay way:
  - [`specs/`](acceptance-tests/specs) — the scenarios themselves
    (`*.spec.ts`).
  - [`abilities/`](acceptance-tests/abilities) — what lets an actor reach the
    system: the support-desk API (in memory or over HTTP) and a browser.
  - [`interactions/`](acceptance-tests/interactions) — things an actor can
    *do* (register, log in, raise a ticket, resolve it, change its subject).
  - [`questions/`](acceptance-tests/questions) — things an actor can *ask*
    about the system (the ticket in the spotlight, how many tickets match a
    search).
  - [`tasks/`](acceptance-tests/tasks) — higher-level tasks composed from
    interactions (signing up, triaging a ticket).
  - [`processes/`](acceptance-tests/processes) — processes performed by
    several actors, each playing a role (a customer and an agent handing
    over a ticket).
  - [`cast.ts`](acceptance-tests/cast.ts) — wires up each actor with the
    abilities to use the support-desk API and a shared `ScenarioContext`.
  - [`serenity.setup.ts`](acceptance-tests/serenity.setup.ts) — a Vitest
    setup file that engages a fresh cast before every test, so
    specs just call `actorCalled('Name')`.
  - [`acceptance-test-mode.ts`](acceptance-tests/acceptance-test-mode.ts) and
    [`server-check.global-setup.ts`](acceptance-tests/server-check.global-setup.ts) —
    pick the mode the tests run in and, in `LOCAL` mode, check that the
    server is up before anything runs.

## Why `serenity-scenario-context`?

Once a ticket is raised, later interactions and questions (resolving it,
changing its subject, reading it back) need to know *which* ticket to act
on — without every scenario having to pass an id around by hand.

`ScenarioContext` solves this by keeping the most recently added object of
a given type "in the spotlight", so `resolveTicket()` with no arguments
naturally acts on the ticket just raised. When a scenario juggles several
tickets at once, a `label` qualifier tells them apart:

```ts
raiseTicket({ label: 'billing' });
raiseTicket({ label: 'login' });

resolveTicket('billing');
```

See [`acceptance-tests/specs/ticket-resolving.spec.ts`](acceptance-tests/specs/ticket-resolving.spec.ts)
and [`acceptance-tests/specs/ticket-subject.spec.ts`](acceptance-tests/specs/ticket-subject.spec.ts)
for the full scenarios, and the [package README](https://www.npmjs.com/package/@bloom-group/serenity-scenario-context)
for more on the API.

## Given, When, Then with `test-phase`

Every scenario is split into phases with
[`@bloom-group/test-phase`](https://github.com/BloomTechNL/test-phase):

```ts
await Given(() => chidi.attemptsTo(signUp(), raiseTicket({ label: 'billing' })));
await When(() => chidi.attemptsTo(resolveTicket('billing')));
await Then(() => chidi.attemptsTo(Ensure.that(ticket('billing'), property('status', equals('resolved')))));
```

The phase is used in two places:

- **At runtime** — [`UseSupportDeskApi`](acceptance-tests/abilities/use-support-desk-api.ts)
  checks `inThenPhase()` and refuses `POST` requests there, so a `Then`
  can only observe the system, never change it. The phase is reset after
  each test in [`serenity.setup.ts`](acceptance-tests/serenity.setup.ts).
- **At lint time** — [`eslint.config.mjs`](eslint.config.mjs) enables the
  `test-phase` ESLint rules: no `Ensure` inside `Given`/`When`, and at most
  one `Given`, `When` and `Then` per test.

## Several actors with `serenity-process`

Some scenarios need more than one actor: a customer raises a ticket and a
support agent resolves it. [`@bloom-group/serenity-process`](https://github.com/BloomTechNL/serenity-process)
offers a `Process`: like a `Task`, but each step is played by a *role*. The
actors are bound only when the process runs, so the same process can be
reused with the roles swapped:

```ts
const ticketHandover = () =>
    Process.where('#customer raises a ticket that #agent resolves',
        step('customer', raiseTicket()),
        step('agent', resolveTicket()),
    );

await When(ticketHandover().with({ customer: chidi, agent: priya }));
```

Because every actor in the cast shares the same `ScenarioContext`, the
agent's `resolveTicket()` finds the ticket the customer just raised. A
process can also nest another one with `subprocess(child, { childRole: 'parentRole' })`.
See [`acceptance-tests/processes/`](acceptance-tests/processes) and
[`acceptance-tests/specs/ticket-handover.spec.ts`](acceptance-tests/specs/ticket-handover.spec.ts).

[`eslint.config.mjs`](eslint.config.mjs) also turns on the package's
`restrict-actor-usage` rule for the specs: an actor may only `attemptsTo(...)`
or be bound to a role in a process's `.with(...)`. Any other use, such as
passing the actor to a helper function, is a lint error. Use `actor.name`
instead.

## Running on Vitest with `serenity-vitest`

The scenarios run on [Vitest](https://vitest.dev), with
[`@bloom-group/serenity-vitest`](https://github.com/BloomTechNL/serenity-vitest)
bringing back Serenity/JS reporting. [`vitest.config.mts`](vitest.config.mts)
registers two parts:

- **`@bloom-group/serenity-vitest/setup`** — a setup file that runs in each
  Vitest worker, starts and finishes a Serenity/JS scene around every test and
  collects the actors' activities. It comes before our own
  [`serenity.setup.ts`](acceptance-tests/serenity.setup.ts).
- **the `@bloom-group/serenity-vitest` reporter** — runs in the main process
  and hands every scenario, with its activities, to the stage crew (here the
  `@serenity-js/console-reporter`). Reporting crew members belong in its
  `crew` option, not in the worker-side setup.

## Two modes: in memory and through the frontend

The same scenarios run in two modes, picked with the `ACCEPTANCE_TEST_MODE`
environment variable (see [`acceptance-test-mode.ts`](acceptance-tests/acceptance-test-mode.ts)):

- **`INMEMORY`** (the default) — actors call the in-memory support-desk API
  directly. No I/O, so a full run takes well under a second.
- **`LOCAL`** — actors use a [server](ticketing-system/frontend) that is
  already running (start it with `npm start`): its server-side rendered
  frontend through Chromium with Playwright, and its JSON API (under `/api`)
  over HTTP. The tests never start the server themselves; if none is running,
  the run fails straight away and says so.

The [`UseSupportDeskApi`](acceptance-tests/abilities/use-support-desk-api.ts) ability
knows both: `UseSupportDeskApi.inMemory()` calls the in-memory API and
`UseSupportDeskApi.at(serverUrl)` calls the running server. The
[cast](acceptance-tests/cast.ts) picks the one for the mode, and only in
`LOCAL` mode gives actors a `BrowseTheWeb` ability, backed by a Playwright browsing session. The interactions and
questions check `actor.hasAbilityTo(BrowseTheWeb)`: an actor who can browse
the web gets the current `Page` from `BrowseTheWeb` and works with its
elements directly (`navigateTo`, `locate(...).enterValue()`, `click()`,
`text()`), finding them the way a screen reader would: by role and
accessible name, such as `new ByRole('button', { name: 'Resolve', exact: true })`.
Any other actor calls the API, and so does every actor in a `Given`: setting
the scene through the API is fast, and only the `When` goes through the
frontend.

Logging in always goes through the API, so every follow-up interaction is
authenticated. In `LOCAL` mode actors browse with
[`BrowseTheWebWithPreparations`](acceptance-tests/abilities/browse-the-web-with-preparations.ts),
a `BrowseTheWeb` that works with any browsing session (here Playwright's)
and runs registered preparations before the browser is next used. An actor
who can browse the web also signs in through the frontend's login form: in a
`Given`, `login` registers that sign-in synchronously, so it only runs once
an interaction or question actually opens a page; in any other phase it signs
in right away.

Playwright's auto-waiting handles timing:
after a form is submitted, the interaction reads the page's `role="status"`
message, or the `role="alert"` message when something went wrong, and fails
with the frontend's error if it is not the expected success message.

## Running the tests

```bash
npm install
npm run lint
npm test              # INMEMORY mode
```

For `LOCAL` mode, start the server first and leave it running:

```bash
npm start             # in one terminal: the server at http://127.0.0.1:3000
npm run test:local    # in another: LOCAL mode, through the browser
```

Set `SERVER_URL` to test against a server somewhere else, or `PORT` to
start it on another port.

`LOCAL` mode needs a browser for Playwright: run `npx playwright-core install
chromium`, or use your installed Google Chrome with `BROWSER_CHANNEL=chrome`.
Set `HEADED=true` to watch the browser.

With the server running you can also click around yourself at
<http://127.0.0.1:3000/register>.

A pre-commit hook (via Husky) runs the type check, the linter and the test
suite before every commit.

## Starting or evolving a suite in a Bloom project

For a **new suite**, copy this project's setup and replace the system under test:

1. Take `package.json` (dependencies and scripts), `vitest.config.mts`,
   `eslint.config.mjs`, `tsconfig.json` and the Husky pre-commit hook.
2. Take `cast.ts`, `serenity.setup.ts`, `acceptance-test-mode.ts` and
   `server-check.global-setup.ts`, and replace `UseSupportDeskApi` in
   `abilities/` with your own abilities.
3. Write interactions, questions, tasks and processes for your own domain,
   following the folders under [`acceptance-tests/`](acceptance-tests).

For an **existing suite**, move toward this project one step at a time.
Each of these is useful on its own:

- run on Vitest with `serenity-vitest`;
- split scenarios into `Given`, `When`, `Then` with `test-phase`, and turn
  on its ESLint rules;
- replace state passed between steps with `serenity-scenario-context`;
- model multi-actor flows as processes with `serenity-process`;
- add a fast in-memory mode next to the mode that goes through the real system.

If your project needs something this project doesn't show yet, it
probably belongs here too: propose adding it, so the standard keeps up with
real projects.
