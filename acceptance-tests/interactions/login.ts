import { Interaction, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ById, ByRole } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { LoginCredentialContext } from './login-credential-context';
import { SessionRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../use-support-desk-api';

export const login = () =>
    Interaction.where('#actor logs in', async actor => {
        const credentials = UseScenarioContext.as(actor)
            .find(LoginCredentialContext, { actor: actor.name });

        if (actor.hasAbilityTo(BrowseTheWeb)) {
            await loginThroughFrontend(actor, credentials);
        }
        else {
            loginThroughApi(actor, credentials);
        }
    });

async function loginThroughFrontend(actor: UsesAbilities, credentials: LoginCredentialContext): Promise<void> {
    const page = await BrowseTheWeb.as(actor).currentPage();

    await page.navigateTo('/login');
    await page.locate(new ByRole('textbox', { name: 'Username', exact: true })).enterValue(credentials.username);
    await page.locate(new ById('password')).enterValue(credentials.password);
    await page.locate(new ByRole('button', { name: 'Log in', exact: true })).click();

    const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
    if (outcome !== 'You are logged in') {
        throw new Error(`Logging in failed: ${ outcome }`);
    }
}

function loginThroughApi(actor: UsesAbilities, credentials: LoginCredentialContext): void {
    const session = UseSupportDeskApi.as(actor).post<SessionRepresentation>('/login', {
        username: credentials.username,
        password: credentials.password,
    }, 200);

    UseSupportDeskApi.as(actor).rememberSessionToken(session.token);
}
