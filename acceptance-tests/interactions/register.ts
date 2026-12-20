import { Interaction, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ById, ByRole } from '@serenity-js/web';
import { inGivenPhase } from '@bloom-group/test-phase';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { LoginCredentialContext } from './login-credential-context';
import { AccountRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';

export const register = () =>
    Interaction.where('#actor registers an account', async actor => {
        const credentials = LoginCredentialContext.random();

        if (actor.hasAbilityTo(BrowseTheWeb) && ! inGivenPhase()) {
            await registerThroughFrontend(actor, credentials);
        }
        else {
            await registerThroughApi(actor, credentials);
        }

        UseScenarioContext.as(actor).add(credentials, { actor: actor.name });
    });

async function registerThroughFrontend(actor: UsesAbilities, credentials: LoginCredentialContext): Promise<void> {
    const page = await BrowseTheWeb.as(actor).currentPage();

    await page.navigateTo('/register');
    await page.locate(new ByRole('textbox', { name: 'Username', exact: true })).enterValue(credentials.username);
    await page.locate(new ById('password')).enterValue(credentials.password);
    await page.locate(new ByRole('button', { name: 'Register', exact: true })).click();

    const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
    if (outcome !== 'Account registered, please log in') {
        throw new Error(`Registering failed: ${ outcome }`);
    }
}

async function registerThroughApi(actor: UsesAbilities, credentials: LoginCredentialContext): Promise<void> {
    await UseSupportDeskApi.as(actor).post<AccountRepresentation>('/register', {
        username: credentials.username,
        password: credentials.password,
    });
}
