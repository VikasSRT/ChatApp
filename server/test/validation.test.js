const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");
const {
  isRoomMember,
  normalizeSearchQuery,
  validateGroupName,
  validateRegistration,
  validateMessageContent,
  normalizePagination,
  MAX_MESSAGE_LENGTH,
} = require("../utils/validation");

test("room membership compares ObjectId values instead of object identity", () => {
  const memberId = new mongoose.Types.ObjectId();
  const sameMemberId = new mongoose.Types.ObjectId(memberId.toString());

  assert.equal(isRoomMember([memberId], sameMemberId), true);
  assert.equal(isRoomMember([memberId], new mongoose.Types.ObjectId()), false);
});

test("group names are trimmed and limited to 3 through 50 characters", () => {
  assert.equal(validateGroupName("  team  ").value, "team");
  assert.match(validateGroupName("  x ").error, /3 and 50/);
  assert.match(validateGroupName("x".repeat(51)).error, /3 and 50/);
  assert.match(validateGroupName("   ").error, /3 and 50/);
});

test("registration validates normalized identity, password strength, and confirmation", () => {
  const valid = validateRegistration({
    username: "  Avery  ",
    email: "AVERY@example.com",
    password: "Strong123",
    confirmPassword: "Strong123",
  });

  assert.deepEqual(valid.value, {
    username: "Avery",
    email: "avery@example.com",
  });
  assert.match(
    validateRegistration({
      username: "Avery",
      email: "avery@example.com",
      password: "x".repeat(129),
      confirmPassword: "x".repeat(129),
    }).error,
    /128 characters or fewer/,
  );
  assert.match(
    validateRegistration({
      username: "Avery",
      email: "avery@example.com",
      password: "weak",
      confirmPassword: "weak",
    }).error,
    /Password must/,
  );
  assert.match(
    validateRegistration({
      username: "Avery",
      email: "avery@example.com",
      password: "Strong123",
      confirmPassword: "Different123",
    }).error,
    /Passwords do not match/,
  );
});

test("user search rejects blank or oversized queries and normalizes valid ones", () => {
  assert.equal(
    normalizeSearchQuery("   ").error,
    "Search must be 1-50 characters",
  );
  assert.equal(
    normalizeSearchQuery("x".repeat(51)).error,
    "Search must be 1-50 characters",
  );
  assert.equal(normalizeSearchQuery("  CASE  ").value, "case");
});

test("message content is trimmed and capped at the supported size", () => {
  assert.equal(validateMessageContent("  hello  ").value, "hello");
  assert.equal(
    validateMessageContent("   ").error,
    "Message content is required",
  );
  assert.match(
    validateMessageContent("x".repeat(MAX_MESSAGE_LENGTH + 1)).error,
    /5000 characters or fewer/,
  );
});

test("pagination defaults safely and rejects invalid cursors or limits", () => {
  assert.deepEqual(normalizePagination().value, {
    limit: 50,
    before: null,
    beforeId: null,
  });
  assert.equal(
    normalizePagination({ limit: 51 }).error,
    "Limit must be between 1 and 50",
  );
  assert.equal(
    normalizePagination({ limit: 10, before: "not-a-date" }).error,
    "Invalid pagination cursor",
  );

  const valid = normalizePagination({
    limit: 25,
    before: "2026-12-31T12:00:00.000Z",
    beforeId: "507f1f77bcf86cd799439011",
  });
  assert.equal(valid.value.limit, 25);
  assert.equal(valid.value.before.toISOString(), "2026-12-31T12:00:00.000Z");
  assert.equal(valid.value.beforeId, "507f1f77bcf86cd799439011");

  assert.equal(
    normalizePagination({
      limit: 25,
      before: "2026-12-31T12:00:00.000Z",
    }).value.before.toISOString(),
    "2026-12-31T12:00:00.000Z",
  );
  assert.equal(
    normalizePagination({
      limit: 25,
      beforeId: "507f1f77bcf86cd799439011",
    }).error,
    "Pagination cursor is incomplete",
  );
});
