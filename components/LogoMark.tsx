/** The ApexChess shield and knight mark. */
export function LogoMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M42 10H158C169 10 178 19 178 30V108C178 130 166 148 148 160L109 186C104 190 96 190 91 186L52 160C34 148 22 130 22 108V30C22 19 31 10 42 10Z"
        fill="#1b1b19"
        stroke="#7dbd53"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        d="M88 152C88 137 94 125 104 117L94 110L79 115L68 108L81 100C90 95 96 88 100 80L106 60L116 81C129 87 137 100 140 114L141 152Z"
        fill="#5a5a54"
      />
      <path d="M90 94L100 92L98 98L89 100Z" fill="#1b1b19" />
      <path
        d="M112 64C128 74 138 90 142 108C144 120 144 134 144 144L127 144C127 130 126 118 123 108C119 94 111 83 100 76Z"
        fill="#7dbd53"
      />
      <path
        d="M84 148H144C148 148 151 151 151 155V162H77V155C77 151 80 148 84 148Z"
        fill="#454540"
      />
      <path d="M79 148H149V153H79Z" fill="#5a5a53" />
    </svg>
  );
}
