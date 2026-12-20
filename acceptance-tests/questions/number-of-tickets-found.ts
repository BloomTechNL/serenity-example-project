import { Answerable, Question, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ByRole } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { TestIdentificationContext } from '../test-identification-context';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';

export function numberOfTicketsFound(options: { searchTerm: Answerable<string> }) {
    return Question.about('number of tickets found', async actor => {
        const searchTerm = await actor.answer(options.searchTerm);
        const testId = UseScenarioContext.as(actor).find(TestIdentificationContext).id;

        const query = new URLSearchParams({ subject: searchTerm, testId });

        return actor.hasAbilityTo(BrowseTheWeb)
            ? await numberOfTicketsFoundThroughFrontend(actor, query)
            : await numberOfTicketsFoundThroughApi(actor, query);
    });
}

async function numberOfTicketsFoundThroughFrontend(actor: UsesAbilities, query: URLSearchParams): Promise<number> {
    const page = await BrowseTheWeb.as(actor).currentPage();
    await page.navigateTo(`/tickets/search?${ query.toString() }`);

    const results = await page.locate(new ByRole('list', { name: 'Search results', exact: true }))
        .elements(new ByRole('listitem', {}));

    return results.length;
}

async function numberOfTicketsFoundThroughApi(actor: UsesAbilities, query: URLSearchParams): Promise<number> {
    const matches = await UseSupportDeskApi.as(actor).get<TicketRepresentation[]>(`/tickets/search?${ query.toString() }`);

    return matches.length;
}
