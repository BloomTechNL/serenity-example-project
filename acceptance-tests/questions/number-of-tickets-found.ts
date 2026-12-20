import { Answerable, Question } from '@serenity-js/core';
import { BrowseTheWeb, ByRole } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { TestIdentificationContext } from '../test-identification-context';
import { UseSupportDeskApi } from '../use-support-desk-api';

export function numberOfTicketsFound(options: { searchTerm: Answerable<string> }) {
    return Question.about('number of tickets found', async actor => {
        const searchTerm = await actor.answer(options.searchTerm);
        const testId = UseScenarioContext.as(actor).find(TestIdentificationContext).id;

        const query = new URLSearchParams({ subject: searchTerm, testId });

        if (actor.hasAbilityTo(BrowseTheWeb)) {
            const page = await BrowseTheWeb.as(actor).currentPage();
            await page.navigateTo(`/tickets/search?${ query.toString() }`);

            const results = await page.locate(new ByRole('list', { name: 'Search results', exact: true }))
                .elements(new ByRole('listitem', {}));

            return results.length;
        }

        const matches = UseSupportDeskApi.as(actor).get<TicketRepresentation[]>(`/tickets/search?${ query.toString() }`);

        return matches.length;
    });
}
