const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const MAX_MESSAGE_LENGTH = 5000;

const isRoomMember = (members, userId) =>
  Array.isArray(members) &&
  members.some((memberId) => String(memberId) === String(userId));

const validateGroupName = (name) => {
  if (typeof name !== "string") {
    return { error: "Group name is required" };
  }

  const trimmedName = name.trim();
  if (trimmedName.length < 3 || trimmedName.length > 50) {
    return { error: "Group name must be between 3 and 50 characters" };
  }

  return { value: trimmedName };
};

const validateRegistration = ({
  username,
  email,
  password,
  confirmPassword,
} = {}) => {
  if (
    typeof username !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof confirmPassword !== "string"
  ) {
    return { error: "Please fill in all fields" };
  }

  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedUsername.length < 2 || normalizedUsername.length > 50) {
    return { error: "Name must be between 2 and 50 characters" };
  }
  if (!emailPattern.test(normalizedEmail)) {
    return { error: "Invalid email address" };
  }
  if (password.length > 128) {
    return { error: "Password must be 128 characters or fewer" };
  }
  if (!passwordPattern.test(password)) {
    return {
      error:
        "Password must be 8+ characters with uppercase, lowercase, and a number",
    };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match" };
  }

  return {
    value: {
      username: normalizedUsername,
      email: normalizedEmail,
    },
  };
};

const normalizeSearchQuery = (query) => {
  if (
    typeof query !== "string" ||
    query.trim().length === 0 ||
    query.trim().length > 50
  ) {
    return { error: "Search must be 1-50 characters" };
  }

  return { value: query.trim().toLowerCase() };
};

const validateMessageContent = (content) => {
  if (typeof content !== "string" || !content.trim()) {
    return { error: "Message content is required" };
  }
  if (content.length > MAX_MESSAGE_LENGTH) {
    return {
      error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`,
    };
  }
  return { value: content.trim() };
};

const normalizePagination = ({ limit, before, beforeId } = {}) => {
  const parsedLimit = limit === undefined ? 50 : Number(limit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
    return { error: "Limit must be between 1 and 50" };
  }

  let cursor = null;
  if (before !== undefined) {
    const date = new Date(before);
    if (typeof before !== "string" || isNaN(date.getTime())) {
      return { error: "Invalid pagination cursor" };
    }
    cursor = date;
  }

  let cursorId = null;
  if (beforeId !== undefined) {
    if (!/^[a-f\d]{24}$/i.test(beforeId)) {
      return { error: "Invalid pagination cursor ID" };
    }
    cursorId = beforeId;
  }

  if (!cursor && cursorId) {
    return { error: "Pagination cursor is incomplete" };
  }

  return {
    value: { limit: parsedLimit, before: cursor, beforeId: cursorId },
  };
};

module.exports = {
  isRoomMember,
  normalizeSearchQuery,
  validateGroupName,
  validateRegistration,
  validateMessageContent,
  normalizePagination,
  MAX_MESSAGE_LENGTH,
};
