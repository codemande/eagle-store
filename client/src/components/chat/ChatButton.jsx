import { openSupportChat } from "./chatEvents";

// A button that opens the support chat. Use it for "Write to us" links.
function ChatButton({ children, className, ...rest }) {
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      {...rest}
      onClick={(event) => {
        rest.onClick?.(event);
        openSupportChat();
      }}
    >
      {children}
    </button>
  );
}

export default ChatButton;
