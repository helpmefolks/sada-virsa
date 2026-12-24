import "./logo.css";

// The name in English, turning into Punjabi and back once. People who prefer less motion see the English one.
export const Logo = () => (
  <span className="logo" role="img" aria-label="Family Tree">
    <span lang="en">Family Tree</span>
    <span lang="pa">ਪਰਿਵਾਰ ਦਾ ਰੁੱਖ</span>
  </span>
);
