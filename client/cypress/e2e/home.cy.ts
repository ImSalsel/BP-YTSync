// Requires the server (npm run dev in /server) and the client (npm run dev in /client).

const uniqueName = (prefix: string) => `${prefix} ${Date.now().toString().slice(-8)}`;

describe('Lobby', () => {
  it('shows the lobby with the default rooms', () => {
    cy.visit('/');
    cy.contains('SalselDJ').should('be.visible');
    cy.get('[data-testid="add-room-tile"]').should('be.visible').and('contain', '+ Add Room');
    cy.get('[data-testid="room-tile"]').should('have.length.at.least', 1);
  });

  it('asks anonymous visitors to sign in first', () => {
    cy.visit('/');
    cy.get('[data-testid="add-room-tile"]').click();
    cy.get('[data-testid="login-panel"]').should('be.visible');
    cy.get('[data-testid="guest-name-input"]').type('Anonymous tester');
    cy.get('[data-testid="guest-login-button"]').click();
    // After signing in the create dialog opens automatically.
    cy.get('[data-testid="create-room-modal"]').should('be.visible');
    cy.get('[data-testid="user-badge"]').should('contain', 'Anonymous tester');
  });

  it('creates a public room and opens it', () => {
    const name = uniqueName('Public');
    cy.visitAsGuest('/', 'Room creator');
    cy.get('[data-testid="add-room-tile"]').click();
    cy.get('[data-testid="create-room-input"]').type(name);
    cy.get('[data-testid="create-room-button"]').click();

    cy.location('pathname').should('match', /^\/room\/public-\d+$/);
    cy.get('[data-testid="room-name"]').should('contain', name);
    cy.get('[data-testid="code-display"]').should('not.exist');
  });

  it('protects private rooms with a code', () => {
    const name = uniqueName('Private');
    cy.visitAsGuest('/', 'Owner');
    cy.get('[data-testid="add-room-tile"]').click();
    cy.get('[data-testid="create-room-input"]').type(name);
    cy.get('[data-testid="private-room"]').click();
    cy.get('[data-testid="create-room-button"]').click();

    cy.get('[data-testid="code-display"]').should('be.visible');
    cy.get('[data-testid="room-code"]')
      .invoke('text')
      .then((code) => {
        cy.location('pathname').then((roomPath) => {
          // Somebody else opens the room without the code…
          cy.visitAsGuest(roomPath, 'Friend');
          cy.get('[data-testid="room-code-input"]').type('WRONG1');
          cy.get('[data-testid="room-code-submit"]').click();
          cy.contains('Incorrect room code').should('be.visible');

          // …and with the right one.
          cy.get('[data-testid="room-code-input"]').clear().type(code);
          cy.get('[data-testid="room-code-submit"]').click();
          cy.get('[data-testid="room-container"]').should('be.visible');
        });
      });
  });
});
