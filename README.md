# Serenity Example Project

An example project showing how to write acceptance tests with
[Serenity/JS](https://serenity-js.org/) (the Screenplay Pattern) combined
with [`@bloom-group/serenity-scenario-context`](https://www.npmjs.com/package/@bloom-group/serenity-scenario-context),
an Ability that gives actors a type-safe, qualifier-aware place to remember
scenario state.

## Layout

- [`ticketing-system/`](ticketing-system) — a tiny in-memory "system under
  test": a support-desk API for registering agents, raising tickets,
  resolving them, and searching by subject.
- [`acceptance-tests/`](acceptance-tests) — the acceptance tests themselves,
  organised the Screenplay way:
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
  - `*.spec.ts` — the scenarios themselves.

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

See [`acceptance-tests/ticket-resolving.spec.ts`](acceptance-tests/ticket-resolving.spec.ts)
and [`acceptance-tests/ticket-subject.spec.ts`](acceptance-tests/ticket-subject.spec.ts)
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

- **At runtime** — [`UseSupportDeskApi`](acceptance-tests/use-support-desk-api.ts)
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
[`acceptance-tests/ticket-handover.spec.ts`](acceptance-tests/ticket-handover.spec.ts).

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

The [`UseSupportDeskApi`](acceptance-tests/use-support-desk-api.ts) ability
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
[`BrowseTheWebWithPreparations`](acceptance-tests/browse-the-web-with-preparations.ts),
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
