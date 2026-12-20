import { TicketRepresentation } from '../support-desk/index';

/**
 * Messages shown after a successful form submission, keyed by the `notice`
 * query parameter the frontend redirects to.
 */
const NOTICES: Record<string, string> = {
    'registered': 'Account registered, please log in',
    'logged-in': 'You are logged in',
    'raised': 'Ticket raised',
    'resolved': 'Ticket resolved',
    'subject-changed': 'Subject changed',
};

export function registerPage(notice?: string): string {
    return layout('Register', notice, `
        <form method="post" action="/register">
            <label for="username">Username</label>
            <input id="username" name="username" required>
            <label for="password">Password</label>
            <input id="password" name="password" type="password" required>
            <button type="submit">Register</button>
        </form>
        <p>Already registered? <a href="/login">Log in</a></p>
    `);
}

export function loginPage(notice?: string): string {
    return layout('Log in', notice, `
        <form method="post" action="/login">
            <label for="username">Username</label>
            <input id="username" name="username" required>
            <label for="password">Password</label>
            <input id="password" name="password" type="password" required>
            <button type="submit">Log in</button>
        </form>
        <p>No account yet? <a href="/register">Register</a></p>
    `);
}

export function newTicketPage(notice?: string): string {
    return layout('Raise a ticket', notice, `
        <form method="post" action="/tickets">
            <label for="subject">Subject</label>
            <input id="subject" name="subject" required>
            <label for="priority">Priority</label>
            <select id="priority" name="priority">
                <option value="normal">normal</option>
                <option value="urgent">urgent</option>
            </select>
            <button type="submit">Raise ticket</button>
        </form>
        ${ searchForm('') }
    `);
}

export function ticketPage(ticket: TicketRepresentation, notice?: string): string {
    const id = escape(ticket.id);

    return layout('Ticket', notice, `
        <dl>
            ${ detail('id', 'Id', ticket.id) }
            ${ detail('subject', 'Subject', ticket.subject) }
            ${ detail('priority', 'Priority', ticket.priority) }
            ${ detail('status', 'Status', ticket.status) }
        </dl>
        <form method="post" action="/tickets/${ id }/subject">
            <label for="new-subject">New subject</label>
            <input id="new-subject" name="subject" required>
            <button type="submit">Change subject</button>
        </form>
        <form method="post" action="/tickets/${ id }/resolve">
            <button type="submit">Resolve</button>
        </form>
        <p><a href="/tickets/new">Raise another ticket</a></p>
    `);
}

export function searchResultsPage(subject: string, tickets: TicketRepresentation[]): string {
    const items = tickets.map(ticket => `
        <li><a href="/tickets/${ escape(ticket.id) }">${ escape(ticket.subject) }</a> (${ escape(ticket.status) })</li>
    `).join('');

    return layout('Search results', undefined, `
        ${ searchForm(subject) }
        <p>${ tickets.length } ticket(s) found</p>
        <ul aria-label="Search results">${ items }</ul>
    `);
}

export function errorPage(message: string): string {
    return layout('Error', undefined, `<p role="alert">${ escape(message) }</p>`);
}

function detail(id: string, term: string, value: string): string {
    return `<dt>${ escape(term) }</dt><dd id="ticket-${ id }">${ escape(value) }</dd>`;
}

function searchForm(subject: string): string {
    return `
        <form method="get" action="/tickets/search" role="search">
            <label for="search-subject">Search by subject</label>
            <input id="search-subject" name="subject" value="${ escape(subject) }">
            <button type="submit">Search</button>
        </form>
    `;
}

function layout(title: string, notice: string | undefined, body: string): string {
    const message = notice ? NOTICES[notice] : undefined;

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>${ escape(title) }</title>
    <style>
        body { font-family: system-ui, sans-serif; max-width: 40rem; margin: 2rem auto; padding: 0 1rem; }
        label, input, select { display: block; margin: .25rem 0; }
        form { margin: 1rem 0; }
        dt { font-weight: bold; }
        [role="status"] { background: #e6f4ea; padding: .5rem; }
        [role="alert"] { background: #fce8e6; padding: .5rem; }
    </style>
</head>
<body>
    <h1>${ escape(title) }</h1>
    ${ message ? `<p role="status">${ escape(message) }</p>` : '' }
    ${ body }
</body>
</html>`;
}

function escape(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
