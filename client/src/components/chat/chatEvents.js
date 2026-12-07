// Lets any "Write to us" link open the floating support chat.
export const OPEN_CHAT_EVENT = "support-chat:open";

export const openSupportChat = () => window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
