# BudgetWise AI Agent Guidelines

## Build Commands

### Development
- `npm run dev` - Start development server (Vite + Express)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run clean` - Remove dist directory

### Type Checking & Linting
- `npm run lint` - Run TypeScript type checking (tsc --noEmit)
- For detailed linting: `npx tsc --noEmit --strict`

### Testing
- No test framework configured yet - add Jest/Vitest as needed
- To run a single test (when implemented): `npm test -- --testNamePattern="your test name"`

### Capacitor (Mobile)
- `npm run cap:sync` - Sync web assets to native projects
- `npm run cap:add:android` - Add Android platform
- `npm run cap:open:android` - Open Android project in Android Studio

## Code Style Guidelines

### File Organization
- React components in `/src/components/` or `/src/features/[domain]/components/`
- Custom hooks in `/src/hooks/` (when created)
- Utility functions in `/src/lib/`
- Types in `/src/types/` or alongside components
- Styles in `index.css` (Tailwind-based)

### Import Order
1. React imports
2. Third-party libraries (alphabetical)
3. Internal imports (relative paths)
4. Type-only imports (when needed)

Example:
```typescript
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { FileText, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type Invoice } from '@/types';
import { useAuth } from '@/hooks/useAuth';
```

### TypeScript Guidelines
- Prefer interfaces for object shapes that may be extended
- Use type aliases for unions, primitives, and complex types
- Always specify return types for functions
- Avoid `any` - use `unknown` with type guards when needed
- Use strict null checks (`--strictNullChecks`)
- Export types when they're part of public API

### Naming Conventions
- Components: PascalCase (e.g., `FreedomNumberCard.tsx`)
- Hooks: camelCase with "use" prefix (e.g., `useAuth.ts`)
- Variables: camelCase
- Constants: UPPER_SNAKE_CASE
- Files: kebab-case for components, camelCase for utilities/hooks
- Events: on[EventName] (e.g., `onSubmit`, `onChange`)

### Error Handling
- Use try/catch for async operations
- Log errors to console with context
- Show user-friendly error messages in UI
- For API calls: check both network errors and API error responses
- Validate inputs before processing
- Use Zod for schema validation when dealing with external data

### Component Structure
1. Imports
2. Type definitions (interface/props)
3. Default values/constants
4. Component function
5. State declarations (useState, useReducer)
6. Effect hooks (useEffect, useLayoutEffect)
7. Event handlers
8. Helper functions
9. JSX return
10. Export statement

### Styling (Tailwind CSS)
- Use utility-first approach
- Extract repetitive patterns to components
- Use `@apply` sparingly in CSS for complex components
- Follow Tailwind's responsive prefix convention (sm:, md:, lg:, xl:, 2xl:)
- Use arbitrary values when needed: `[height:23px]`
- Maintain consistent spacing (use 4px increments: p-2, p-3, p-4, etc.)

### Performance Considerations
- Use React.memo for components with stable props
- Use useMemo/useCallback for expensive computations
- Lazy load non-critical components with React.lazy
- Optimize images (use next-gen formats, proper sizing)
- Debounce expensive inputs (search, filters)
- Use virtual scrolling for long lists (when implemented)
- Minimize re-renders by splitting state logically

### Accessibility (a11y)
- Use semantic HTML elements
- Provide meaningful alt text for images
- Ensure sufficient color contrast (WCAG AA minimum)
- Use proper heading hierarchy (h1-h6)
- Make interactive elements keyboard accessible
- Use ARIA labels when needed
- Test with screen readers (VoiceOver, NVDA)

### Security Best Practices
- Never store secrets in client-side code
- Validate and sanitize all user inputs
- Use HTTPS in production
- Implement proper CORS policies
- Use HTTP-only cookies for tokens
- Implement rate limiting on API endpoints
- Sanitize HTML output to prevent XSS
- Use environment variables for configuration

### Git Workflow
- Commit early, commit often
- Write clear, descriptive commit messages
- Format: "type(scope): subject"
- Types: feat, fix, docs, style, refactor, perf, test, chore
- Example: "feat(invoices): add line item validation"
- Keep commits focused on single changes
- Push regularly to remote repository

### Documentation
- Comment complex logic, not obvious code
- Use JSDoc for public APIs and complex functions
- Update README when adding significant features
- Document environment variables in .env.example
- Keep inline comments minimal and valuable

### Specific to This Project
- Use Supabase for database/auth operations
- Handle loading states with skeleton UI or spinners
- Use motion.js for animations (framerate of 60fps target)
- Implement proper error boundaries where needed
- Use Tailwind's dark mode support when implementing themes
- Follow PWA guidelines for offline capabilities
- Ensure all modals have proper focus trapping
- Use lucide-react consistently for icons

## AI Agent Configuration

### OpenCode Agent Setup

This project uses OpenCode with OpenRouter for AI-assisted development.

#### Available Agents

**fullstack-dev** - Senior full-stack developer agent
- Expertise: 1000+ published apps on Google Play and Apple App Store
- Specialization: React Native, Flutter, web development
- Model: google/gemini-2.0-flash-001 (via OpenRouter)
- Temperature: 0.3 (focused, deterministic outputs)

#### Usage

```bash
# Run with fullstack-dev agent
opencode run --agent fullstack-dev

# Interactive session
opencode --agent fullstack-dev
```

#### Agent Capabilities

- **Code Review**: Identifies bugs, performance issues, and security vulnerabilities
- **Layout Improvements**: Suggests UI/UX enhancements following project conventions
- **Performance Optimization**: Detects memory leaks, unnecessary re-renders, and inefficient patterns
- **App Store Compliance**: Reviews code against Google Play and Apple App Store guidelines
- **Bug Detection**: Finds common React/TypeScript anti-patterns and potential crashes

#### Validation

Test the agent's bug detection capabilities:

```bash
# The file src/__tests__/agent-validation.tsx contains intentional bugs:
# - Missing null checks
# - Memory leaks (uncleared intervals)
# - Race conditions in async state updates
# - XSS vulnerabilities
# - Accessibility issues
# - Inefficient re-renders

# Run agent review on the test file
opencode run --agent fullstack-dev "Review src/__tests__/agent-validation.tsx for bugs"
```

#### Configuration Files

- `.opencode/config.json` - Agent definitions and model settings
- `.opencode/package.json` - OpenCode plugin dependencies

#### Model Providers

- **Primary**: OpenRouter (google/gemini-2.0-flash-001)
- **Fallback**: Configured in `.opencode/config.json`
- **Cost**: Free tier models preferred for development

#### Best Practices When Working with Agents

1. **Be Specific**: Provide clear context about what you want reviewed or implemented
2. **Reference Files**: Include file paths when asking for code changes
3. **Validate Output**: Always review agent suggestions before applying
4. **Security First**: Never share secrets, tokens, or sensitive data in prompts
5. **Follow Conventions**: Agent should follow project conventions defined in this file

## AI Agent Configuration

### OpenCode Agent Setup

This project uses OpenCode with OpenRouter for AI-assisted development.

#### Available Agents

**fullstack-dev** - Senior full-stack developer agent
- Expertise: 1000+ published apps on Google Play and Apple App Store
- Specialization: React Native, Flutter, web development
- Model: google/gemini-2.0-flash-001 (via OpenRouter)
- Temperature: 0.3 (focused, deterministic outputs)

#### Usage

```bash
# Run with fullstack-dev agent
opencode run --agent fullstack-dev

# Interactive session
opencode --agent fullstack-dev
```

#### Agent Capabilities

- **Code Review**: Identifies bugs, performance issues, and security vulnerabilities
- **Layout Improvements**: Suggests UI/UX enhancements following project conventions
- **Performance Optimization**: Detects memory leaks, unnecessary re-renders, and inefficient patterns
- **App Store Compliance**: Reviews code against Google Play and Apple App Store guidelines
- **Bug Detection**: Finds common React/TypeScript anti-patterns and potential crashes

#### Validation

Test the agent's bug detection capabilities:

```bash
# The file src/__tests__/agent-validation.tsx contains intentional bugs:
# - Missing null checks
# - Memory leaks (uncleared intervals)
# - Race conditions in async state updates
# - XSS vulnerabilities
# - Accessibility issues
# - Inefficient re-renders

# Run agent review on the test file
opencode run --agent fullstack-dev "Review src/__tests__/agent-validation.tsx for bugs"
```

#### Configuration Files

- `.opencode/config.json` - Agent definitions and model settings
- `.opencode/package.json` - OpenCode plugin dependencies

#### Model Providers

- **Primary**: OpenRouter (google/gemini-2.0-flash-001)
- **Fallback**: Configured in `.opencode/config.json`
- **Cost**: Free tier models preferred for development

#### Best Practices When Working with Agents

1. **Be Specific**: Provide clear context about what you want reviewed or implemented
2. **Reference Files**: Include file paths when asking for code changes
3. **Validate Output**: Always review agent suggestions before applying
4. **Security First**: Never share secrets, tokens, or sensitive data in prompts
5. **Follow Conventions**: Agent should follow project conventions defined in this file