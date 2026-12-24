const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const isRoomMember = (members, userId) =>
  Array.isArray(members) &&
  members.some((memberId) => String(memberId) === String(userId));

const validateGroupName = (name) => {
  if (typeof name !== "string") {
    return { error: "Group name is required" };
  }

  const trimmedName = name.trim();
  if (trimmedName.length < 3 || name.length > 50) {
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

module.exports = {
  isRoomMember,
  normalizeSearchQuery,
  validateGroupName,
  validateRegistration,
};
