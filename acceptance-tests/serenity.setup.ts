import { engage } from '@serenity-js/core';
import { resetPhase } from '@bloom-group/test-phase';
import { chromium } from 'playwright-core';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

import { acceptanceTestMode, serverUrl } from './acceptance-test-mode';
import { Server, SupportDeskCast } from './cast';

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
