/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
// ZCode (Z.ai / Zhipu AI coding environment) app icon:
// dark rounded-square tile with a bold white stylized "Z".
// The Z path is the @lobehub/icons ZAI mark, scaled to fit inside the tile.
import type { SVGProps } from 'react'

type IconZcodeProps = SVGProps<SVGSVGElement> & {
  size?: number
}

export function IconZcode({ size = 20, ...props }: IconZcodeProps) {
  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox='0 0 24 24'
      width={size}
      height={size}
      {...props}
    >
      <rect
        width='24'
        height='24'
        rx='4'
        fill='#2D2D2D'
        stroke='#ffffff'
        strokeOpacity='0.3'
        strokeWidth='0.5'
      />
      <g transform='translate(4.5 4.5) scale(0.625)'>
        <path
          d='M12.105 2L9.927 4.953H.653L2.83 2h9.276zM23.254 19.048L21.078 22h-9.242l2.174-2.952h9.244zM24 2L9.264 22H0L14.736 2H24z'
          fill='#fff'
        />
      </g>
    </svg>
  )
}
