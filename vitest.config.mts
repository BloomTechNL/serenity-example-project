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
        testTimeout: local ? 30_000 : 5_000,
        hookTimeout: local ? 30_000 : 10_000,
        reporters: [
            ['@bloom-group/serenity-vitest', {
                specDirectory: 'acceptance-tests/specs',
                crew: [
                    '@serenity-js/console-reporter',
                    ['@serenity-js/html-reporter', {
                        outputDirectory: 'target/site/serenity',
                        specDirectory: 'acceptance-tests/specs',
                    }],
                ],
            }],
        ],
    },
});
