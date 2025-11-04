# Browser Automation Guide

This document provides guidance for using MCP browser automation to test the Avrora 2 mobile chat interface.

## Overview

Avrora 2 uses `data-testid` attributes on key interactive elements to enable reliable browser automation testing through MCP (Model Context Protocol). These test IDs provide stable selectors that don't change between page loads.

## Available Test IDs

### Mobile Chat Components

| Test ID | Element | Location |
|---------|---------|----------|
| `mobile-chat-page` | Main container | `mobile-chat-page.tsx` |
| `mobile-chat-header` | Header bar | `mobile-chat-page.tsx` |
| `mobile-chat-input` | Text input textarea | `simple-chat-input.tsx` |
| `mobile-send-button` | Submit/send button | `simple-chat-input.tsx` |
| `mobile-stop-button` | Stop generation button | `simple-chat-input.tsx` |
| `mobile-attach-button` | File attachment button | `simple-chat-input.tsx` |
| `mobile-messages-container` | Messages scroll area | `messages-list.tsx` |
| `mobile-message-{id}` | Individual message | `message-bubble.tsx` |
| `mobile-suggestion-{index}` | Smart suggestion button | `smart-suggestions.tsx` |

## MCP Browser Automation Actions

### 1. Start Browser

```javascript
{
  action: "start",
  browser: "chrome",  // or "firefox", "webkit", "msedge"
  headless: false     // false to see browser window
}
```

### 2. Navigate to Page

```javascript
{
  action: "navigate",
  url: "https://avrora.click/m"
}
```

### 3. Type in Input

Use `data-testid` selector:

```javascript
{
  action: "type",
  element: "[data-testid='mobile-chat-input']",
  text: "Привет, Аврора!"
}
```

### 4. Click Button

```javascript
{
  action: "click",
  element: "[data-testid='mobile-send-button']"
}
```

### 5. Fill Form

For multiple fields:

```javascript
{
  action: "fill_form",
  fields: [
    {
      selector: "[data-testid='mobile-chat-input']",
      value: "Test message"
    }
  ]
}
```

### 6. Take Screenshot

```javascript
{
  action: "screenshot",
  fullPage: true
}
```

### 7. Get Console Messages

**Note:** For Next.js projects, prefer using `nextjs_runtime` MCP tool instead of console messages, as it provides superior error reporting directly from the dev server.

```javascript
{
  action: "console_messages",
  errorsOnly: true
}
```

### 8. Evaluate JavaScript

```javascript
{
  action: "evaluate",
  script: "document.title"
}
```

**Important:** Keep scripts simple - complex multiline functions may fail serialization.

### 9. Close Browser

```javascript
{
  action: "close"
}
```

## Common Testing Patterns

### Test 1: Send Message

```javascript
// 1. Navigate to chat
{ action: "navigate", url: "https://avrora.click/m" }

// 2. Type message
{
  action: "type",
  element: "[data-testid='mobile-chat-input']",
  text: "Привет, как дела?"
}

// 3. Click send
{ action: "click", element: "[data-testid='mobile-send-button']" }

// 4. Wait for response (check for streaming indicator)
{
  action: "evaluate",
  script: "document.querySelector('[data-testid=mobile-chat-header]').textContent"
}
```

### Test 2: Click Suggestion

```javascript
// 1. Wait for suggestions to load
{
  action: "evaluate",
  script: "document.querySelector('[data-testid^=mobile-suggestion]') !== null"
}

// 2. Click first suggestion
{ action: "click", element: "[data-testid='mobile-suggestion-0']" }

// 3. Verify input populated
{
  action: "evaluate",
  script: "document.querySelector('[data-testid=mobile-chat-input]').value"
}
```

### Test 3: Verify Messages Render

```javascript
// 1. Navigate and send message
{ action: "navigate", url: "https://avrora.click/m/chat-uuid" }

// 2. Wait for messages container
{
  action: "evaluate",
  script: "document.querySelector('[data-testid=mobile-messages-container]') !== null"
}

// 3. Count messages
{
  action: "evaluate",
  script: "document.querySelectorAll('[data-testid^=mobile-message]').length"
}

// 4. Take screenshot
{ action: "screenshot", fullPage: true }
```

## Best Practices

### ✅ DO

1. **Use data-testid selectors** - they're stable and semantic
   ```javascript
   element: "[data-testid='mobile-chat-input']"
   ```

2. **Keep evaluate scripts simple** - single expressions work best
   ```javascript
   script: "document.title"
   ```

3. **Wait between actions** - give page time to update
   - Use MCP's built-in waiting (it handles most cases automatically)
   - For custom waits, use simple evaluate checks

4. **Use Next.js runtime tools** - when testing Next.js apps
   - `nextjs_runtime` tool provides better error reporting
   - Access to server-side diagnostics
   - Real-time build status

### ❌ DON'T

1. **Don't use dynamic refs** - they change between page loads
   ```javascript
   // BAD
   ref: "e24"

   // GOOD
   element: "[data-testid='mobile-chat-input']"
   ```

2. **Don't use complex evaluate functions** - serialization fails
   ```javascript
   // BAD
   script: `
     const data = localStorage.getItem('key');
     return { data, parsed: JSON.parse(data) };
   `

   // GOOD
   script: "localStorage.getItem('key')"
   ```

3. **Don't rely on element text** - it may be translated or change
   ```javascript
   // BAD
   element: "button:has-text('Отправить')"

   // GOOD
   element: "[data-testid='mobile-send-button']"
   ```

## Troubleshooting

### Issue: Element not found

**Solution:** Use data-testid selectors instead of refs or text:
```javascript
element: "[data-testid='mobile-chat-input']"
```

### Issue: Evaluate script fails

**Solution:** Simplify script to single expression:
```javascript
// Instead of complex function, use simple property access
script: "document.querySelector('[data-testid=mobile-chat-input]').value"
```

### Issue: Click timeout

**Solution:** Ensure element is visible and clickable:
```javascript
// Check if element exists first
{ action: "evaluate", script: "document.querySelector('[data-testid=mobile-send-button]') !== null" }

// Then click
{ action: "click", element: "[data-testid='mobile-send-button']" }
```

### Issue: Type action not working

**Solution:** Ensure element is focused and not disabled:
```javascript
// Click to focus first
{ action: "click", element: "[data-testid='mobile-chat-input']" }

// Then type
{ action: "type", element: "[data-testid='mobile-chat-input']", text: "message" }
```

## Next.js Runtime Integration

For Next.js applications, use the `nextjs_runtime` MCP tool for better diagnostics:

```javascript
// 1. List available tools
{ action: "list_tools" }

// 2. Call Next.js tool (example: get errors)
{
  action: "call_tool",
  toolName: "nextjs__get_errors"
}

// 3. Get route info
{
  action: "call_tool",
  toolName: "nextjs__get_routes"
}
```

This provides:
- Real-time build errors
- Runtime diagnostics
- Route information
- Component tree inspection

## Examples from Avrora 2

### Complete Test Flow

```javascript
// Start browser
{ action: "start", browser: "chrome", headless: false }

// Navigate
{ action: "navigate", url: "https://avrora.click/m" }

// Login (if needed - manual step)
// User: "adiom@list.ru"

// Type message
{
  action: "type",
  element: "[data-testid='mobile-chat-input']",
  text: "Расскажи о своих интересах"
}

// Send message
{ action: "click", element: "[data-testid='mobile-send-button']" }

// Wait for response
{
  action: "evaluate",
  script: "document.querySelector('[data-testid=mobile-chat-header] p').textContent"
}
// Should return "Печатает..." during streaming

// Take screenshot
{ action: "screenshot", fullPage: true }

// Check tool calls rendered
{
  action: "evaluate",
  script: "document.querySelectorAll('.tool-call-badge').length"
}

// Close
{ action: "close" }
```

## Additional Resources

- [MCP Browser Automation Tool](mcp://browser_eval)
- [Next.js Runtime Tool](mcp://nextjs_runtime)
- [Playwright Documentation](https://playwright.dev) (underlying tech)
