// Requires the server and the client to be running.
// Playlists and the DJ rotation need a Google session, so they are covered by the
// server tests (server/src/server.test.ts) rather than here.

describe('Room', () => {
  beforeEach(() => {
    cy.visitAsGuest('/room/music', 'Listener');
  });

  it('renders the room layout', () => {
    cy.get('[data-testid="room-container"]').should('be.visible');
    cy.get('[data-testid="video-player"]').should('be.visible');
    cy.get('[data-testid="playlist-toggle"]').should('be.visible');
    cy.get('[data-testid="side-panel"]').should('be.visible');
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

  it('lets guests listen but explains that DJing needs Google sign-in', () => {
    cy.get('[data-testid="playlist-toggle"]').should('be.disabled').and('contain', 'Google');
    cy.get('[data-testid="playlist-drawer"]').should('not.exist');
    cy.get('[data-testid="waitlist"]').should('contain', 'Google');
  });
});
