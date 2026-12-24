import "./logo.css";

// The name in English, turning into Punjabi and back once. People who prefer less motion see the English one.
// Beside it a wide old banyan, with roots hanging from its branches.
export const Logo = () => (
  <span className="logo" role="img" aria-label="Family Tree">
    <svg viewBox="0 0 132 88" aria-hidden="true">
      <path fill="#d9c79c" d="M14 82q52-8 104 0l-6 4H20z" />
      <g fill="none" stroke="#7a4a2b" strokeLinecap="round">
        <path strokeWidth="2" d="M27 50v33M39 48v35M94 48v35M106 50v33" />
        <path strokeWidth="1.4" d="M33 50v17M48 48v14M85 48v14M100 50v17" />
        <path strokeWidth="6" d="M63 60C54 48 40 46 26 46M69 60C78 48 92 46 106 46M66 62V38" />
      </g>
      <path fill="#7a4a2b" d="M57 52q9 7 18 0c-1 14 1 24 9 32-7-2-12-2-15-1l-3 3-3-3c-3-1-8-1-15 1 8-8 10-18 9-32z" />
      <path fill="#4f7a2c" d="M8 47C1 40 5 29 15 29 15 18 28 13 37 18 42 7 57 3 66 8 75 3 90 7 95 18 104 13 117 18 117 29 127 29 131 40 124 47 117 54 106 53 100 49 92 55 82 54 77 49 71 54 61 54 55 49 50 54 40 55 32 49 26 53 15 54 8 47Z" />
      <path fill="#6f9c3a" d="M14 40C10 33 17 27 24 31 25 21 37 18 43 25 46 13 60 11 67 18 76 11 88 15 90 25 97 19 108 22 108 31 116 29 120 36 115 41 107 45 100 42 96 38 90 44 80 43 76 38 70 44 60 43 55 38 50 43 40 43 36 38 30 43 20 45 14 40Z" />
      <path fill="#95bd52" d="M44 28C47 18 59 17 64 24 58 23 50 24 44 28ZM76 22C82 18 88 21 88 27 84 24 80 23 76 22ZM20 35C22 30 28 30 31 34 27 33 23 33 20 35ZM98 31C102 27 107 29 108 34 105 32 101 31 98 31Z" />
    </svg>
    <span className="names">
      <span lang="en">Family Tree</span>
      <span lang="pa">ਪਰਿਵਾਰ ਦਾ ਰੁੱਖ</span>
    </span>
  </span>
);
