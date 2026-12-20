import { configure, engage } from '@serenity-js/core';
import { Photographer, TakePhotosOfFailures } from '@serenity-js/web';
import { resetPhase } from '@bloom-group/test-phase';
import { reportPhasesToSerenity } from '@bloom-group/test-phase/serenity';
import { chromium } from 'playwright-core';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

import { acceptanceTestMode, serverUrl } from './acceptance-test-mode';
import { Server, SupportDeskCast } from './cast';

// The Photographer has to run here, in the worker, next to the actors.
// Its photos travel with the test's other events to the reporter's crew.
// `configure` also resets the cast and timeouts to their defaults,
// which is harmless here: the cast is engaged per test, below.
configure({
    crew: [ Photographer.whoWill(TakePhotosOfFailures) ],
});

// Reports Given, When and Then as steps, with what the actors do in them nested under them.
reportPhasesToSerenity();

let server: Server | undefined;

beforeAll(async () => {
    if (acceptanceTestMode() !== 'LOCAL') {
        return;
    }

    const browser = await chromium.launch({
        // e.g. BROWSER_CHANNEL=chrome to use the installed Google Chrome instead of Playwright's Chromium
        channel: process.env.BROWSER_CHANNEL,
        headless: process.env.HEADED !== 'true',
    });

    server = { browser, url: serverUrl() };
});

afterAll(async () => {
    await server?.browser.close();
    server = undefined;
});

beforeEach(() => {
    engage(new SupportDeskCast(server));
});

afterEach(() => {
    resetPhase();
});
