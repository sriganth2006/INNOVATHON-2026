# INNOVATHON 2026 – AI DEVELOPMENT RULES

## Project Reference
- Always read PROJECT_SPEC.md before implementing features.
- Follow the approved implementation plan.
- Build the project according to the specified technology stack.

## Development Rules
1. Use React + Vite + Tailwind CSS for frontend.
2. Use Node.js + Express + MongoDB for backend.
3. Follow MVC architecture.
4. Keep frontend and backend in separate folders.
5. Write clean, modular, beginner-friendly code.
6. Never hardcode passwords, API keys or secrets.
7. Use environment variables for sensitive information.
8. Never overwrite existing files without inspecting them.
9. Maintain consistent API responses:
   { success, message, data }
10. Implement centralized error handling and input validation.

## Phase Rules
1. Implement only the phase explicitly requested.
2. Follow the ten phases in PROJECT_SPEC.md.
3. Do not skip requirements.
4. Do not start the next phase automatically.
5. Wait for explicit user approval before continuing.
6. Preserve working code from previous phases.
7. Update docs/PHASE_STATUS.md after each phase.

## Testing Rules
1. Start the backend server.
2. Start the frontend server when applicable.
3. Test relevant API endpoints.
4. Open the application in a browser when applicable.
5. Test actual user interactions.
6. Check terminal and browser console errors.
7. Fix errors before reporting completion.
8. Never claim a test passed unless it was actually executed.
9. Report any testing limitations honestly.

## After Every Phase, Report
- Files created or modified.
- Dependencies installed.
- Features implemented.
- Commands to run the application.
- Tests performed.
- Actual test results.
- Known issues.
- Remaining work.

## Security
- Never expose database credentials or API secrets.
- Keep .env files out of Git.
- Validate and sanitize user inputs.
- Enforce role-based access control.
- Protect uploaded files.