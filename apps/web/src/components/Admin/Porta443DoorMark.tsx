import React from 'react'

/**
 * Monochrome Porta443 doorway mark (source: `porta443.svg`, inherits `currentColor`).
 */
export const Porta443DoorMark: React.FC<{ className?: string; size?: number }> = ({
  className,
  size = 16,
}) => {
  const width = Math.round((size * 285) / 450)
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 285 450"
      width={width}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M270 230C278.284 230 285 236.716 285 245V435C285 443.284 278.284 450 270 450H15C6.71573 450 0 443.284 0 435V245C0 236.716 6.71573 230 15 230H31V235C31 243.284 37.7157 250 46 250H66C74.2843 250 81 243.284 81 235V230H270Z"
        fill="currentColor"
      />
      <path
        d="M270 0C278.284 0 285 6.71573 285 15V205C285 213.284 278.284 220 270 220H81V215C81 206.716 74.2843 200 66 200H46C37.7157 200 31 206.716 31 215V220H15C6.71573 220 0 213.284 0 205V15C0 6.71573 6.71573 0 15 0H270Z"
        fill="currentColor"
      />
    </svg>
  )
}
