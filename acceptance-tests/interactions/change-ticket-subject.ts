import { Interaction, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ByRole } from '@serenity-js/web';
import { inGivenPhase } from '@bloom-group/test-phase';

import { Qualifiers, UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';

import { TicketContext } from './ticket-context';

export const changeTicketSubject = (newSubject: string, label?: string) =>
    Interaction.where(
        label
            ? `#actor changes the subject of the ticket labelled ${ label } to "${ newSubject }"`
            : `#actor changes the subject of the ticket in the spotlight to "${ newSubject }"`,
        async actor => {
            const qualifiers: Qualifiers = label ? { label } : {};
            const piece = UseScenarioContext.as(actor).findPiece(TicketContext, qualifiers);

            const ticketContext = piece.value;

            if (actor.hasAbilityTo(BrowseTheWeb) && ! inGivenPhase()) {
                await changeTicketSubjectThroughFrontend(actor, ticketContext, newSubject);
            }
            else {
                await changeTicketSubjectThroughApi(actor, ticketContext, newSubject);
            }

            piece.replace(ticketContext.changeSubject(newSubject));
        },
    );

async function changeTicketSubjectThroughFrontend(actor: UsesAbilities, ticketContext: TicketContext, newSubject: string): Promise<void> {
    const page = await BrowseTheWeb.as(actor).currentPage();

    await page.navigateTo(`/tickets/${ encodeURIComponent(ticketContext.id) }`);
    await page.locate(new ByRole('textbox', { name: 'New subject', exact: true })).enterValue(newSubject);
    await page.locate(new ByRole('button', { name: 'Change subject', exact: true })).click();

    const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
    if (outcome !== 'Subject changed') {
        throw new Error(`Changing the subject failed: ${ outcome }`);
    }
}

async function changeTicketSubjectThroughApi(actor: UsesAbilities, ticketContext: TicketContext, newSubject: string): Promise<void> {
    await UseSupportDeskApi.as(actor).post<TicketRepresentation>(
        `/tickets/${ ticketContext.id }/subject`, { subject: newSubject }, 200,
    );
}
