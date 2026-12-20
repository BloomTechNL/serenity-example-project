import { engage } from '@serenity-js/core';
import { resetPhase } from '@bloom-group/test-phase';
import { chromium, type Browser } from 'playwright-core';
import { afterAll, afterEach, beforeAll, beforeEach, inject } from 'vitest';

import { Frontend, SupportDeskCast } from './cast';

let frontend: Frontend | undefined;

beforeAll(async () => {
    const url = inject('frontendUrl');

    if (url) {
        const browser: Browser = await chromium.launch({
            // e.g. BROWSER_CHANNEL=chrome to use the installed Google Chrome instead of Playwright's Chromium
            channel: process.env.BROWSER_CHANNEL,
            headless: process.env.HEADED !== 'true',
        });
        frontend = { browser, url };
    }
});

afterAll(async () => {
    await frontend?.browser.close();
    frontend = undefined;
});

beforeEach(() => {
    engage(new SupportDeskCast(frontend));
});

afterEach(() => {
    resetPhase();
});
