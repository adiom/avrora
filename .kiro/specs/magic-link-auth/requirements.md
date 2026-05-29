# Requirements Document

## Introduction

This document specifies the requirements for implementing a Magic Link Authentication System that provides passwordless authentication using email-based magic links and temporary codes. The system supports both production email delivery and development mode with manual code entry, integrates with NextAuth.js, and includes OAuth provider support.

## Glossary

- **Magic Link**: A unique, time-limited URL sent to a user's email that allows authentication without a password
- **Magic Token**: An 8-digit numeric code that serves as the authentication credential within the magic link
- **Authentication System**: The complete system responsible for user identity verification and session management
- **NextAuth Provider**: A configured authentication provider that integrates with NextAuth.js framework
- **Rate Limiting**: A mechanism to prevent abuse by limiting the number of authentication attempts per time period
- **CSRF Protection**: Cross-Site Request Forgery protection to prevent unauthorized requests

## Requirements

### Requirement 1

**User Story:** As a user, I want to authenticate using my email address without a password, so that I can access the application securely and conveniently.

#### Acceptance Criteria

1. WHEN a user enters their email address and requests authentication, THE Authentication System SHALL generate a unique 8-digit magic token
2. WHEN a magic token is generated, THE Authentication System SHALL set an expiration time of 15 minutes from creation
3. WHEN a user clicks a magic link or enters a valid code, THE Authentication System SHALL authenticate the user and create a session
4. WHEN a magic token expires, THE Authentication System SHALL reject authentication attempts using that token
5. WHEN a magic token is used successfully, THE Authentication System SHALL mark it as used and prevent reuse

### Requirement 2

**User Story:** As a user, I want to receive magic links via email in production, so that I can authenticate securely from any device.

#### Acceptance Criteria

1. WHEN the system is running in production mode, THE Authentication System SHALL send magic links to the user's email address
2. WHEN an email is sent, THE Authentication System SHALL include a clickable magic link with the format `/hi/{token}`
3. WHEN a user clicks the magic link, THE Authentication System SHALL validate the token and authenticate the user
4. WHEN email delivery fails, THE Authentication System SHALL provide appropriate error feedback to the user

### Requirement 3

**User Story:** As a developer, I want to use manual code entry during development, so that I can test authentication without email infrastructure.

#### Acceptance Criteria

1. WHEN the system is running in development mode, THE Authentication System SHALL display the 8-digit code in the server console
2. WHEN in development mode, THE Authentication System SHALL provide a manual code entry interface
3. WHEN a user enters a valid code manually, THE Authentication System SHALL authenticate the user successfully
4. WHEN an invalid code is entered, THE Authentication System SHALL reject the authentication attempt with clear error messaging

### Requirement 4

**User Story:** As a system administrator, I want rate limiting on authentication attempts, so that the system is protected from abuse and spam.

#### Acceptance Criteria

1. WHEN a user requests magic links, THE Authentication System SHALL limit requests to 3 attempts per 15-minute period per email address
2. WHEN the rate limit is exceeded, THE Authentication System SHALL reject further requests and display the remaining cooldown time
3. WHEN the cooldown period expires, THE Authentication System SHALL allow new authentication requests
4. WHEN rate limiting is triggered, THE Authentication System SHALL log the event for monitoring purposes

### Requirement 5

**User Story:** As a user, I want automatic user account creation, so that I can start using the application immediately without separate registration.

#### Acceptance Criteria

1. WHEN a user authenticates with an email that doesn't exist in the system, THE Authentication System SHALL create a new user account automatically
2. WHEN a user account is created, THE Authentication System SHALL store the email address and generate a unique user ID
3. WHEN a user authenticates with an existing email, THE Authentication System SHALL use the existing user account
4. WHEN user creation fails, THE Authentication System SHALL provide appropriate error handling and user feedback

### Requirement 6

**User Story:** As a user, I want OAuth authentication options, so that I can use my existing social media accounts to sign in.

#### Acceptance Criteria

1. WHEN OAuth providers are configured, THE Authentication System SHALL display OAuth login buttons alongside magic link authentication
2. WHEN a user clicks an OAuth provider button, THE Authentication System SHALL redirect to the provider's authentication flow
3. WHEN OAuth authentication succeeds, THE Authentication System SHALL create or update the user account and establish a session
4. WHEN OAuth authentication fails, THE Authentication System SHALL redirect back to the login page with appropriate error messaging

### Requirement 7

**User Story:** As a system administrator, I want secure token management, so that authentication credentials cannot be compromised or misused.

#### Acceptance Criteria

1. WHEN magic tokens are generated, THE Authentication System SHALL use cryptographically secure random number generation
2. WHEN tokens are stored, THE Authentication System SHALL include creation timestamp, expiration time, and usage status
3. WHEN the system starts up, THE Authentication System SHALL clean up expired and used tokens from the database
4. WHEN tokens are validated, THE Authentication System SHALL check expiration, usage status, and existence in a single atomic operation

### Requirement 8

**User Story:** As a developer, I want NextAuth.js integration, so that the authentication system works seamlessly with the existing session management infrastructure.

#### Acceptance Criteria

1. WHEN implementing authentication providers, THE Authentication System SHALL use NextAuth.js provider configuration patterns
2. WHEN users authenticate successfully, THE Authentication System SHALL create NextAuth.js compatible sessions with user ID and type
3. WHEN session callbacks are triggered, THE Authentication System SHALL populate session data with user information from the database
4. WHEN JWT tokens are created, THE Authentication System SHALL include user ID and user type in the token payload