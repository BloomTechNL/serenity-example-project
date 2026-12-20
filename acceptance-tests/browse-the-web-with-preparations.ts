import { Discardable, Initialisable } from '@serenity-js/core';
import { BrowseTheWeb, type BrowsingSession, type Page } from '@serenity-js/web';

type Preparation = (page: Page) => Promise<void>;

/**
 * Browses the web in any browsing session (Playwright, WebdriverIO, ...),
 * but first does whatever was registered with `prepare`, such as signing the
 * browser in with a session set up through the API.
 *
 * Registering is synchronous and costs nothing: the preparations run lazily,
 * the next time an interaction actually uses the browser. An actor who never
 * touches the browser never pays for them.
 */
export class BrowseTheWebWithPreparations extends BrowseTheWeb implements Initialisable, Discardable {

    static using(session: BrowsingSession<Page>): BrowseTheWebWithPreparations {
        return new BrowseTheWebWithPreparations(session);
    }

    private readonly preparations: Preparation[] = [];

    /**
     * Registers something to do in the browser before it is next used.
     */
    prepare(preparation: Preparation): void {
        this.preparations.push(preparation);
    }

    override async currentPage(): Promise<Page> {
        const page = await super.currentPage();

        while (this.preparations.length > 0) {
            const preparation = this.preparations.shift() as Preparation;
            await preparation(page);
        }

        return page;
    }

    // Like the integration-specific abilities, let the session set itself up
    // and, when the actor is dismissed, close its browser context.

    async initialise(): Promise<void> {
        if (Initialisable.isInitialisable(this.session)) {
            await this.session.initialise();
        }
    }

    isInitialised(): boolean {
        return Initialisable.isInitialisable(this.session)
            ? this.session.isInitialised()
            : true;
    }

    async discard(): Promise<void> {
        if (Discardable.isDiscardable(this.session)) {
            await this.session.discard();
        }
    }
}
