## Summary

What changed, and which screen, adapter, or document it affects.

## How to test

- [ ] `cd web && npm run build`
- [ ] `cd web && npm test`
- [ ] `cd integrations/lobu && npm run validate` (if role files changed)
- [ ] Other:

## Checklist

- [ ] No secrets, `.env` files, client records, or workspace stores are included
- [ ] New behaviour is covered by a test or by steps a reviewer can repeat
- [ ] Docs that describe the changed command or screen are updated
- [ ] `RUNTIME_EGRESS_APPROVED` stays false in examples and tests that should not call out

## Screenshots

Optional. Use synthetic data only.
