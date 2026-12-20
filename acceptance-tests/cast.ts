import { Actor, Cast } from '@serenity-js/core';
import { BrowseTheWebWithPlaywright } from '@serenity-js/playwright';
import type { Browser } from 'playwright-core';

import { ScenarioContext, UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { SupportDeskApi } from '../ticketing-system/index';
import { TestIdentificationContext } from './test-identification-context';
import { UseSupportDeskApi } from './use-support-desk-api';

/**
 * Where actors can find the frontend, in LOCAL mode only.
 */
export interface Frontend {
    readonly browser: Browser;
    readonly url: string;
}

export class SupportDeskCast implements Cast {
    private readonly scenarioContext = new ScenarioContext();

    public constructor(private readonly frontend?: Frontend) {
        this.scenarioContext.add(TestIdentificationContext.random());
    }

    prepare(actor: Actor): Actor {
        actor.whoCan(
            UseScenarioContext.using(this.scenarioContext),
            UseSupportDeskApi.using(SupportDeskApi.instance()),
        );

        if (this.frontend) {
            actor.whoCan(BrowseTheWebWithPlaywright.using(this.frontend.browser, { baseURL: this.frontend.url }));
        }

        return actor;
    }
}
