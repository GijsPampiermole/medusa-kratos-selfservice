const randomString = () => (Math.random() + 1).toString(36).substring(7)
const randomPassword = () => randomString() + randomString()
const randomEmail = () => randomString() + "@" + randomString() + ".com"

context("Ory Kratos pages", () => {
  const email = randomEmail()
  const password = randomPassword()

  beforeEach(() => {
    cy.clearCookies({ domain: null })
  })

  it("can load the login page", () => {
    cy.visit("/login")
    cy.get('[name="method"]').should("exist")
  })

  it("can load the registration page", () => {
    cy.visit("/registration")
    cy.get('[name="traits.email"]').should("exist")
    cy.get('[name="method"]').should("exist")
  })

  it("can load the verification page", () => {
    cy.visit("/verification")
    cy.get('[name="method"]').should("exist")
  })

  it("can load the recovery page", () => {
    cy.visit("/recovery")
    cy.get('[name="method"]').should("exist")
  })

  // The old "Welcome to Ory" page moved to /admin; "/" now only sends a
  // signed-out visitor on to the login page.
  it("sends a signed-out visitor from / to the login page", () => {
    cy.visit("/")
    cy.location("pathname").should("eq", "/login")
    cy.get('[name="method"]').should("exist")
  })
})
