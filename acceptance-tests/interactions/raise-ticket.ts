import { randomUUID } from 'node:crypto';

import { Interaction } from '@serenity-js/core';
import { BrowseTheWeb, ByCss, ByRole, SelectOption } from '@serenity-js/web';

import { UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { TestIdentificationContext } from '../test-identification-context';
import { UseSupportDeskApi } from '../use-support-desk-api';
import { TicketContext } from './ticket-context';

export type TicketStatus = 'open' | 'resolved';
export type TicketPriority = 'normal' | 'urgent';

const PLACEHOLDER_SUBJECTS = [
    'Something needs looking into',
    'Please take a look at this',
    'Having some trouble here',
    'This does not seem right',
];

function randomSubject(): string {
    return PLACEHOLDER_SUBJECTS[Math.floor(Math.random() * PLACEHOLDER_SUBJECTS.length)];
}

export const raiseTicket = (details: {
    label?: string;
    priority?: TicketPriority;
    subject?: string;
} = {}) => {
    return Interaction.where(`#actor raises a ticket`, async actor => {
        const testId = UseScenarioContext.as(actor).findOne(TestIdentificationContext).id;
        const subject = `${ details.subject ?? randomSubject() } [${ testId }]`;

        let id: string;

        if (actor.hasAbilityTo(BrowseTheWeb)) {
            const page = await BrowseTheWeb.as(actor).currentPage();

            await page.navigateTo('/tickets/new');
            await page.locate(new ByRole('textbox', { name: 'Subject', exact: true })).enterValue(subject);
            await page.locate(new ByRole('combobox', { name: 'Priority', exact: true })).selectOptions(SelectOption.withValue(details.priority ?? 'normal'));
            await page.locate(new ByRole('button', { name: 'Raise ticket', exact: true })).click();

            const outcome = await page.locate(new ByCss('[role="status"], [role="alert"]')).text();
            if (outcome !== 'Ticket raised') {
                throw new Error(`Raising a ticket failed: ${ outcome }`);
            }

            // the frontend shows the new ticket at /tickets/<id>
            const { pathname } = await page.url();
            id = decodeURIComponent(pathname.replace('/tickets/', ''));
        }
        else {
            id = UseSupportDeskApi.as(actor).post<TicketRepresentation>('/tickets', {
                subject,
                priority: details.priority,
            }).id;
        }

        const ticketContext = new TicketContext(id, subject);

        UseScenarioContext.as(actor).add(ticketContext, { label: details.label ?? randomUUID() });
    });
};
