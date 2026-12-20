import { AddressInfo } from 'node:net';
import { Server } from 'node:http';

import { SupportDeskApi } from '../support-desk/index';

import { createFrontend } from './frontend';

export interface RunningFrontend {
    readonly url: string;
    stop(): Promise<void>;
}

export function startFrontend(port = 0, api = new SupportDeskApi()): Promise<RunningFrontend> {
    return new Promise((resolve, reject) => {
        const server: Server = createFrontend(api).listen(port, '127.0.0.1', () => {
            const address = server.address() as AddressInfo;

            resolve({
                url: `http://127.0.0.1:${ address.port }`,
                stop: () => new Promise((stopped, failed) =>
                    server.close(error => error ? failed(error) : stopped()),
                ),
            });
        });

        server.on('error', reject);
    });
}

if (require.main === module) {
    startFrontend(Number(process.env.PORT ?? 3000)).then(frontend => {
        console.log(`Support desk frontend running at ${ frontend.url }`);
    });
}
