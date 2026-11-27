// Requires the server and the client to be running. The search test also needs
// YOUTUBE_API_KEY on the server; run it with `npx cypress run --expose withYouTube=true`.

describe('Room', () => {
  beforeEach(() => {
    cy.visitAsGuest('/room/music', 'Listener');
  });

  it('renders the room layout', () => {
    cy.get('[data-testid="room-container"]').should('be.visible');
    cy.get('[data-testid="search-bar"]').should('be.visible');
    cy.get('[data-testid="video-player"]').should('be.visible');
    cy.get('[data-testid="queue-container"]').should('be.visible');
    cy.get('[data-testid="now-playing"]').should('be.visible');
  });

  it('sends chat messages', () => {
    const text = `hello ${Date.now()}`;
    cy.get('[data-testid="tab-chat"]').click();
    cy.get('[data-testid="chat-input"]').type(`${text}{enter}`);
    cy.get('[data-testid="chat-messages"]').should('contain', text);
  });

  it('lists the people in the room', () => {
    cy.get('[data-testid="tab-users"]').click();
    cy.get('[data-testid="user-list"]').should('contain', 'Listener (you)');
  });

  it('searches YouTube, plays the chosen video and lets the DJ skip it', function () {
    if (!Cypress.expose('withYouTube')) this.skip();

    cy.get('[data-testid="search-bar"]').type('lofi hip hop{enter}');
    cy.get('[data-testid="add-result"]', { timeout: 10_000 }).first().click();

    cy.get('[data-testid="video-player"] iframe')
      .should('have.attr', 'src')
      .and('include', 'youtube');
    cy.get('[data-testid="now-playing"]').should('contain', 'DJ Listener');

    cy.get('[data-testid="skip"]').click();
  });
});
