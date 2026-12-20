import { acceptanceTestMode, serverUrl } from './acceptance-test-mode';

/**
 * In LOCAL mode the tests use a server that is already running: this only
 * checks that it is there, so a missing server fails the run with a clear message.
 */
export default async function checkServerIsRunning() {
    if (acceptanceTestMode() !== 'LOCAL') {
        return;
    }

    const url = serverUrl();

    await fetch(url).catch(() => {
        throw new Error(`No server is running at ${ url }. Start it with \`npm start\` before running the tests in LOCAL mode.`);
    });
}
