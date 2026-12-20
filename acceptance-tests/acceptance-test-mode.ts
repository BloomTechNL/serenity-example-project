/**
 * How the acceptance tests reach the system under test, chosen with the
 * `ACCEPTANCE_TEST_MODE` environment variable:
 *
 * - `INMEMORY` (default): actors call the in-memory support-desk API directly, without any I/O.
 * - `LOCAL`: a frontend server is started locally and actors use it through a browser.
 */
export type AcceptanceTestMode = 'INMEMORY' | 'LOCAL';

const MODES: readonly AcceptanceTestMode[] = [ 'INMEMORY', 'LOCAL' ];

export function acceptanceTestMode(): AcceptanceTestMode {
    const mode = process.env.ACCEPTANCE_TEST_MODE ?? 'INMEMORY';

    if (! (MODES as readonly string[]).includes(mode)) {
        throw new Error(`ACCEPTANCE_TEST_MODE must be one of ${ MODES.join(', ') }, but was "${ mode }"`);
    }

    return mode as AcceptanceTestMode;
}
