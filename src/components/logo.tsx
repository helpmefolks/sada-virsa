import "./logo.css";

// The name in Punjabi, turning into English and back once. People who prefer less motion see the Punjabi one.
export const Logo = () => (
  <span className="logo" role="img" aria-label="Sada Virsa">
    <span lang="pa">ਸਾਡਾ ਵਿਰਸਾ</span>
    <span lang="en">Sada Virsa</span>
  </span>
);
