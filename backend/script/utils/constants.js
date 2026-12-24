const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};
const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};
const VALID_STATUSES = Object.keys(STATUS_LABELS);
const VALID_PRIORITIES = Object.keys(PRIORITY_LABELS);
const VALID_TEAM_COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];
const AVATAR_COLORS = [
  'avatar-indigo',
  'avatar-emerald',
  'avatar-sky',
  'avatar-amber',
  'avatar-rose',
  'avatar-violet',
  'avatar-teal',
];
function pickAvatarColor(index = 0) {
  return AVATAR_COLORS[Math.abs(index) % AVATAR_COLORS.length];
}

module.exports = {
  STATUS_LABELS,
  PRIORITY_LABELS,
  VALID_STATUSES,
  VALID_PRIORITIES,
  VALID_TEAM_COLORS,
  AVATAR_COLORS,
  pickAvatarColor,
};