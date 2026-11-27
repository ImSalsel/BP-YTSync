/// <reference types="cypress" />

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** Signs in as a guest through the API and opens `path` with that session. */
      visitAsGuest(path: string, name?: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add('visitAsGuest', (path: string, name = 'Cypress') => {
  cy.request('POST', '/api/auth/guest', { name }).then(({ body }) => {
    cy.visit(path, {
      onBeforeLoad: (win) => win.localStorage.setItem('ytsync.session', JSON.stringify(body)),
    });
  });
});

export {};
