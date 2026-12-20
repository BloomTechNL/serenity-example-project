import { Interaction, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ByRole } from '@serenity-js/web';
import { inGivenPhase } from '@bloom-group/test-phase';

import { Qualifiers, UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';

import { TicketContext } from './ticket-context';

export const resolveTicket = (label?: string) =>
    Interaction.where(
        label ? `#actor resolves the ticket labelled ${ label }` : '#actor resolves the ticket in the spotlight',
        async actor => {
            const qualifiers: Qualifiers = label ? { label } : {};
            const ticketContext = UseScenarioContext.as(actor).find(TicketContext, qualifiers);

            if (actor.hasAbilityTo(BrowseTheWeb) && ! inGivenPhase()) {
                await resolveTicketThroughFrontend(actor, ticketContext);
            }
            else {
                await resolveTicketThroughApi(actor, ticketContext);
            }
        },
    );

async function resolveTicketThroughFrontend(actor: UsesAbilities, ticketContext: TicketContext): Promise<void> {
    const page = await BrowseTheWeb.as(actor).currentPage();

    await page.navigateTo(`/tickets/${ encodeURIComponent(ticketContext.id) }`);
    await page.locate(new ByRole('button', { name: 'Resolve', exact: true })).click();

    const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
    if (outcome !== 'Ticket resolved') {
        throw new Error(`Resolving the ticket failed: ${ outcome }`);
    }
}

async function resolveTicketThroughApi(actor: UsesAbilities, ticketContext: TicketContext): Promise<void> {
    await UseSupportDeskApi.as(actor).post<TicketRepresentation>(
        `/tickets/${ ticketContext.id }/resolve`, undefined, 200,
    );
}
