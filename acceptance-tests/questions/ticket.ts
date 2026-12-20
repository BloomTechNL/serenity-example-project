import { Question, UsesAbilities } from '@serenity-js/core';
import { BrowseTheWeb, ById } from '@serenity-js/web';

import { Qualifiers, UseScenarioContext } from '@bloom-group/serenity-scenario-context';
import { TicketRepresentation } from '../../ticketing-system/index';
import { UseSupportDeskApi } from '../abilities/use-support-desk-api';
import { TicketPriority, TicketStatus } from '../interactions/raise-ticket';
import {TicketContext} from "../interactions/ticket-context";

interface TicketDetails {
    subject: string;
    priority: TicketPriority;
    status: TicketStatus;
}

export function ticket(label?: string) {
    const description = label ? `ticket labelled ${ label }` : 'the ticket in the spotlight';

    return Question.about(description, async actor => {
        const qualifiers: Qualifiers = label ? { label } : {};
        const ticketContext = UseScenarioContext.as(actor).find(TicketContext, qualifiers);

        return actor.hasAbilityTo(BrowseTheWeb)
            ? await ticketThroughFrontend(actor, ticketContext)
            : await ticketThroughApi(actor, ticketContext);
    });
}

async function ticketThroughFrontend(actor: UsesAbilities, ticketContext: TicketContext): Promise<TicketDetails> {
    const page = await BrowseTheWeb.as(actor).currentPage();
    await page.navigateTo(`/tickets/${ encodeURIComponent(ticketContext.id) }`);

    return {
        subject: await page.locate(new ById('ticket-subject')).text(),
        priority: await page.locate(new ById('ticket-priority')).text() as TicketPriority,
        status: await page.locate(new ById('ticket-status')).text() as TicketStatus,
    };
}

async function ticketThroughApi(actor: UsesAbilities, ticketContext: TicketContext): Promise<TicketDetails> {
    const representation = await UseSupportDeskApi.as(actor).get<TicketRepresentation>(`/tickets/${ ticketContext.id }`);

    return {
        subject: representation.subject,
        priority: representation.priority,
        status: representation.status,
    };
}

export function expectedTicket(label?: string) {
    const description = label ? `remembered ticket labelled ${ label }` : 'the remembered ticket in the spotlight';

    return Question.about(description, actor => {
        const qualifiers: Qualifiers = label ? { label } : {};
        const found = UseScenarioContext.as(actor).find(TicketContext, qualifiers);

        return {
            subject: found.subject,
        };
    });
}
