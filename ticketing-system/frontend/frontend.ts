import express, { Request, Response } from 'express';

import { ErrorRepresentation, HttpApi, HttpResponse } from '../http/index';
import { AccountRepresentation, SessionRepresentation, TicketRepresentation } from '../support-desk/index';

import { errorPage, loginPage, newTicketPage, registerPage, searchResultsPage, ticketPage } from './pages';

export const SESSION_COOKIE = 'support-desk-session';

/**
 * A server-side rendered frontend for the support desk, which also serves the API itself under /api.
 *
 * It talks to the support-desk API the way a backend-for-frontend would:
 * every form post turns into an API call, and the session token the API
 * hands out at login is kept in a cookie.
 */
export function createFrontend(api: HttpApi): express.Express {
    const app = express();

    // The support-desk API itself, as JSON, for clients that are not a browser.
    app.use('/api', express.json(), (request, response) => {
        const headers: Record<string, string> = request.headers.authorization
            ? { Authorization: request.headers.authorization }
            : {};

        const result = request.method === 'GET'
            ? api.get(request.url, headers)
            : api.post(request.url, request.body, headers);

        response.status(result.status).json(result.body);
    });

    app.use(express.urlencoded({ extended: false }));

    app.get('/', (request, response) => {
        response.redirect(sessionToken(request) ? '/tickets/new' : '/login');
    });

    app.get('/register', (request, response) => {
        response.send(registerPage(notice(request)));
    });

    app.post('/register', (request, response) => {
        const result = api.post<AccountRepresentation>('/register', {
            username: request.body.username,
            password: request.body.password,
        });

        whenSuccessful(response, result, 201, () => response.redirect(303, '/login?notice=registered'));
    });

    app.get('/login', (request, response) => {
        response.send(loginPage(notice(request)));
    });

    app.post('/login', (request, response) => {
        const result = api.post<SessionRepresentation>('/login', {
            username: request.body.username,
            password: request.body.password,
        });

        whenSuccessful(response, result, 200, session => {
            response.cookie(SESSION_COOKIE, session.token, { httpOnly: true, sameSite: 'strict' });
            response.redirect(303, '/tickets/new?notice=logged-in');
        });
    });

    app.get('/tickets/new', (request, response) => {
        response.send(newTicketPage(notice(request)));
    });

    app.post('/tickets', (request, response) => {
        const result = api.post<TicketRepresentation>('/tickets', {
            subject: request.body.subject,
            priority: request.body.priority,
        }, authorised(request));

        whenSuccessful(response, result, 201, ticket => response.redirect(303, `/tickets/${ encodeURIComponent(ticket.id) }?notice=raised`));
    });

    app.get('/tickets/search', (request, response) => {
        const query = new URLSearchParams();
        for (const name of [ 'subject', 'testId' ]) {
            const value = request.query[name];
            if (typeof value === 'string') {
                query.set(name, value);
            }
        }

        const result = api.get<TicketRepresentation[]>(`/tickets/search?${ query.toString() }`, authorised(request));

        whenSuccessful(response, result, 200, tickets => response.send(searchResultsPage(query.get('subject') ?? '', tickets)));
    });

    app.get('/tickets/:id', (request, response) => {
        const result = api.get<TicketRepresentation>(ticketPath(request), authorised(request));

        whenSuccessful(response, result, 200, ticket => response.send(ticketPage(ticket, notice(request))));
    });

    app.post('/tickets/:id/resolve', (request, response) => {
        const result = api.post<TicketRepresentation>(`${ ticketPath(request) }/resolve`, undefined, authorised(request));

        whenSuccessful(response, result, 200, ticket => response.redirect(303, `/tickets/${ encodeURIComponent(ticket.id) }?notice=resolved`));
    });

    app.post('/tickets/:id/subject', (request, response) => {
        const result = api.post<TicketRepresentation>(`${ ticketPath(request) }/subject`, {
            subject: request.body.subject,
        }, authorised(request));

        whenSuccessful(response, result, 200, ticket => response.redirect(303, `/tickets/${ encodeURIComponent(ticket.id) }?notice=subject-changed`));
    });

    return app;
}

function notice(request: Request): string | undefined {
    return typeof request.query.notice === 'string' ? request.query.notice : undefined;
}

function ticketPath(request: Request): string {
    return `/tickets/${ encodeURIComponent(String(request.params.id)) }`;
}

function authorised(request: Request): Record<string, string> {
    const token = sessionToken(request);

    return token ? { Authorization: `Bearer ${ token }` } : {};
}

function sessionToken(request: Request): string | undefined {
    const cookies = request.headers.cookie ?? '';

    for (const cookie of cookies.split(';')) {
        const [ name, ...value ] = cookie.trim().split('=');
        if (name === SESSION_COOKIE) {
            return decodeURIComponent(value.join('='));
        }
    }

    return undefined;
}

function whenSuccessful<Body>(
    response: Response,
    result: HttpResponse<Body | ErrorRepresentation>,
    expectedStatus: number,
    onSuccess: (body: Body) => void,
): void {
    if (result.status !== expectedStatus) {
        const message = typeof result.body === 'object' && result.body !== null && 'error' in result.body
            ? result.body.error
            : `Unexpected status ${ result.status }`;

        response.status(result.status).send(errorPage(message));

        return;
    }

    onSuccess(result.body as Body);
}
