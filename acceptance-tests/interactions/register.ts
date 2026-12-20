import { Interaction } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ById, ByRole } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { LoginCredentialContext } from './login-credential-context';
import { AccountRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../use-support-desk-api';

export const register = () =>
    Interaction.where('#actor registers an account', async actor => {
        const credentials = LoginCredentialContext.random();

        if (actor.hasAbilityTo(BrowseTheWeb)) {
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
        else {
            UseSupportDeskApi.as(actor).post<AccountRepresentation>('/register', {
                username: credentials.username,
                password: credentials.password,
            });
        }

        UseScenarioContext.as(actor).add(credentials, { actor: actor.name });
    });
