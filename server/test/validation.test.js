const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");
const {
  isRoomMember,
  normalizeSearchQuery,
  validateGroupName,
  validateRegistration,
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
