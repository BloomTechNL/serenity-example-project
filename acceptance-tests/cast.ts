import { Actor, Cast } from '@serenity-js/core';
import { BrowseTheWebWithPlaywright } from '@serenity-js/playwright';
import type { Browser } from 'playwright-core';

import { ScenarioContext, UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TestIdentificationContext } from './test-identification-context';
import { UseSupportDeskApi } from './use-support-desk-api';

/**
 * The running server and the browser to use it with, in LOCAL mode only.
 */
export interface Server {
    readonly browser: Browser;
    readonly url: string;
}

export class SupportDeskCast implements Cast {
    private readonly scenarioContext = new ScenarioContext();

    public constructor(private readonly server?: Server) {
        this.scenarioContext.add(TestIdentificationContext.random());
    }

    prepare(actor: Actor): Actor {
        actor.whoCan(UseScenarioContext.using(this.scenarioContext));

        if (this.server) {
            actor.whoCan(
                UseSupportDeskApi.at(this.server.url),
                BrowseTheWebWithPlaywright.using(this.server.browser, { baseURL: this.server.url }),
            );
        }
        else {
            actor.whoCan(UseSupportDeskApi.inMemory());
        }

        return actor;
    }
}
