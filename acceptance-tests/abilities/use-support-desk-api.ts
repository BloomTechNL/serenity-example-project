import { Ability, LogicError } from '@serenity-js/core';
import { inThenPhase } from '@bloom-group/test-phase';

import { ErrorRepresentation, HttpResponse, SupportDeskApi } from '../../ticketing-system/index';

type Response<Body> = HttpResponse<Body | ErrorRepresentation>;

/**
 * Where the requests go: the in-memory `SupportDeskApi` (answers right away)
 * or a running server over HTTP (answers later).
 */
interface SupportDeskConnection {
    get<Body>(path: string, headers?: Record<string, string>): Response<Body> | Promise<Response<Body>>;
    post<Body>(path: string, body?: unknown, headers?: Record<string, string>): Response<Body> | Promise<Response<Body>>;
}

/**
 * Lets an actor call the support-desk API, either the in-memory one (INMEMORY
 * mode) or the one of a running server, over HTTP (LOCAL mode).
 */
export class UseSupportDeskApi extends Ability {

    static inMemory(): UseSupportDeskApi {
        return new UseSupportDeskApi(SupportDeskApi.instance());
    }

    static at(serverUrl: string): UseSupportDeskApi {
        return new UseSupportDeskApi(new SupportDeskOverHttp(serverUrl));
    }

    private token: string | undefined;

    constructor(private readonly connection: SupportDeskConnection) {
        super();
    }

    rememberSessionToken(token: string): void {
        this.token = token;
    }

    async get<ResponseBody>(path: string): Promise<ResponseBody> {
        return this.unwrap(await this.connection.get<ResponseBody>(path, this.headers()), 200, `GET ${ path }`);
    }

    async post<ResponseBody>(path: string, body?: unknown, expectedStatus = 201): Promise<ResponseBody> {
        if (inThenPhase()) {
            throw new LogicError(`POST ${ path } changes the system under test, which is not allowed in the Then phase`);
        }

        return this.unwrap(await this.connection.post<ResponseBody>(path, body, this.headers()), expectedStatus, `POST ${ path }`);
    }

    private headers(): Record<string, string> {
        return this.token
            ? { Authorization: `Bearer ${ this.token }` }
            : {};
    }

    private unwrap<ResponseBody>(
        response: Response<ResponseBody>,
        expectedStatus: number,
        requestLine: string,
    ): ResponseBody {
        if (response.status !== expectedStatus) {
            const message = isErrorRepresentation(response.body)
                ? response.body.error
                : `unexpected status ${ response.status }`;

            throw new Error(`${ requestLine } failed: ${ message }`);
        }

        return response.body as ResponseBody;
    }
}

/**
 * The support-desk API of a running server, which serves it under /api.
 */
class SupportDeskOverHttp implements SupportDeskConnection {

    constructor(private readonly serverUrl: string) {
    }

    get<Body>(path: string, headers: Record<string, string> = {}): Promise<Response<Body>> {
        return this.request<Body>('GET', path, undefined, headers);
    }

    post<Body>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response<Body>> {
        return this.request<Body>('POST', path, body, headers);
    }

    private async request<Body>(method: string, path: string, body: unknown, headers: Record<string, string>): Promise<Response<Body>> {
        const response = await fetch(new URL(`/api${ path }`, this.serverUrl), {
            method,
            headers: { 'Content-Type': 'application/json', ...headers },
            body: body === undefined ? undefined : JSON.stringify(body),
        });

        return { status: response.status, body: await response.json() as Body | ErrorRepresentation };
    }
}

function isErrorRepresentation(body: unknown): body is ErrorRepresentation {
    return typeof body === 'object' && body !== null && 'error' in body;
}
