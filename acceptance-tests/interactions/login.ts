import { Interaction } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ById, ByRole, Page } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { LoginCredentialContext } from './login-credential-context';
import { SessionRepresentation } from '../../ticketing-system/index';
import { BrowseTheWebWithPreparations } from '../abilities/browse-the-web-with-preparations';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';
import {inGivenPhase} from "@bloom-group/test-phase";

/**
 * Always logs in through the API first, so every follow-up interaction that
 * calls the API is authenticated.
 *
 * An actor who can browse the web also signs their browser in, through the
 * frontend's login form:
 *
 * - in a Given, that is only setting the scene, so the sign-in is registered
 *   with `BrowseTheWebWithPreparations` and runs lazily, the first time a
 *   later interaction or question actually uses the browser;
 * - in any other phase, logging in is what the scenario is about, so the
 *   browser signs in right away.
 */
export const login = () =>
    Interaction.where('#actor logs in', async actor => {
        const credentials = UseScenarioContext.as(actor)
            .find(LoginCredentialContext, { actor: actor.name });

        const session = await UseSupportDeskApi.as(actor).post<SessionRepresentation>('/login', {
            username: credentials.username,
            password: credentials.password,
        }, 200);

        UseSupportDeskApi.as(actor).rememberSessionToken(session.token);

        if (actor.hasAbilityTo(BrowseTheWebWithPreparations) && inGivenPhase()) {
            BrowseTheWebWithPreparations.as(actor).prepare(page => signInBrowser(page, credentials));
        }

        if (actor.hasAbilityTo(BrowseTheWeb) && !inGivenPhase()) {
            const page = await BrowseTheWeb.as(actor).currentPage();
            await signInBrowser(page, credentials);
        }
    });

async function signInBrowser(page: Page, credentials: LoginCredentialContext): Promise<void> {
    await page.navigateTo('/login');
    await page.locate(new ByRole('textbox', { name: 'Username', exact: true })).enterValue(credentials.username);
    await page.locate(new ById('password')).enterValue(credentials.password);
    await page.locate(new ByRole('button', { name: 'Log in', exact: true })).click();

    const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
    if (outcome !== 'You are logged in') {
        throw new Error(`Signing in the browser failed: ${ outcome }`);
    }
}
