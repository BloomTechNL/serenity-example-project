import { defineConfig } from 'vitest/config';

const local = process.env.ACCEPTANCE_TEST_MODE === 'LOCAL';

export default defineConfig({
    test: {
        include: ['acceptance-tests/**/*.spec.ts'],
        globalSetup: ['./acceptance-tests/server-check.global-setup.ts'],
        setupFiles: [
            '@bloom-group/serenity-vitest/setup',
            './acceptance-tests/serenity.setup.ts',
        ],
        // Driving a browser takes longer than calling the in-memory API.
        testTimeout: local ? 30_000 : 5_000,
        hookTimeout: local ? 30_000 : 10_000,
        reporters: [
            ['@bloom-group/serenity-vitest', {
                specDirectory: 'acceptance-tests/specs',
                crew: [
                    '@serenity-js/console-reporter',
                    // Turns each scenario into a JSON report: its step tree, with the
                    // Photographer's screenshots attached to the steps they belong to.
                    '@serenity-js/serenity-bdd',
                    // Writes those reports and screenshots to disk, where `npm run report` finds them.
                    ['@serenity-js/core:ArtifactArchiver', { outputDirectory: 'target/site/serenity' }],
                ],
            }],
        ],
    },
});
