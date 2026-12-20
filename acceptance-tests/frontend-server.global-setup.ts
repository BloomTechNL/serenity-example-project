import type { TestProject } from 'vitest/node';

import { startFrontend } from '../ticketing-system/frontend/index';

import { acceptanceTestMode } from './acceptance-test-mode';

declare module 'vitest' {
    export interface ProvidedContext {
        frontendUrl: string | undefined;
    }
}

/**
 * In LOCAL mode, starts the support-desk frontend once for the whole test run
 * and hands its URL to the test workers.
 */
export default async function setup(project: TestProject) {
    if (acceptanceTestMode() !== 'LOCAL') {
        project.provide('frontendUrl', undefined);

        return;
    }

    const frontend = await startFrontend();
    project.provide('frontendUrl', frontend.url);

    return () => frontend.stop();
}
