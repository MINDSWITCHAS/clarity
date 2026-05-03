export * from "./generated/api";
// Note: ./generated/types is intentionally NOT re-exported — every name in
// types/ duplicates a name already exported from api.ts (zod schema vs TS
// interface for the same body), and the duplication produced TS2308 errors.
// Consumers that need the inferred TS type should use `z.infer<typeof X>`.
