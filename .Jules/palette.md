## 2025-05-22 - [Accessibility: Icon-only buttons]
**Learning:** Icon-only buttons (like FABs) are inaccessible to screen reader users if they lack descriptive ARIA labels. Users rely on these labels to understand the action of the button when no text is visible.
**Action:** Always ensure interactive icon-only elements have an `aria-label` that clearly describes their function. Use existing translation strings to maintain localization.
